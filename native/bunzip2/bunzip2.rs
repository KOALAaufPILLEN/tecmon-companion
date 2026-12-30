//! bzip2-Entpacker fuer Demos als WebAssembly. Gegenstueck zu `lib/demoReplay/bunzip2.ts`, gleiches Verhalten.
//!
//! Bauen mit `node scripts/bunzip2-wasm.mjs`. Ablauf im Browser: `lib/demoReplay/bunzip2Rust.ts`.
//!
//! Die meiste Zeit kostet der Rueckweg von Burrows-Wheeler: Jeder Schritt springt an eine zufaellige Stelle in 3,6 MB
//! und wartet auf den Speicher. `unwind()` verfolgt die Kette eines Blocks deshalb an `LANES` Stellen zugleich und
//! setzt die Stuecke danach zusammen. Kaputte Dateien enden immer in einem Fehlercode, nie in einem Absturz.
use core::arch::wasm32::*;

/// So viele Stellen der Kette werden abwechselnd verfolgt.
const LANES: usize = 12;
/// In so viele Stuecke (hoechstens) wird die Kette geteilt; mehr Stuecke lasten die Spuren gleichmaessiger aus.
const PIECES: usize = 256;
/// Kennzeichen in `chain`: Hier beginnt ein Stueck.
const PIECE: u32 = 1 << 31;
const GROUP_SIZE: usize = 50;
const MAX_CODE_LEN: usize = 20;
/// Codes bis zu dieser Laenge (fast alle) stehen direkt in einer Tabelle.
const FAST_BITS: u32 = 10;
/// So viele gepackte Bytes sollen vorliegen, bevor ein Block versucht wird.
const LOOKAHEAD: usize = 1 << 20;
const OUT_CHUNK: usize = 1 << 20;

const NEED_MORE: i32 = 0;
const OUTPUT: i32 = 1;
const DONE: i32 = 2;

#[derive(Clone, Copy, PartialEq)]
enum Fail {
    /// Es fehlen Bytes; ob das ein Fehler ist, entscheidet `ended`.
    Short,
    NotBzip2 = -1,
    Empty = -2,
    Damaged = -3,
    Checksum = -4,
    CutOff = -5,
    Outdated = -6,
}
use Fail::*;

type Res<T> = Result<T, Fail>;

/// CRC-32 mit hoechstem Bit zuerst, acht Bytes je Schritt.
const CRC: [[u32; 256]; 8] = {
    let mut t = [[0u32; 256]; 8];
    let mut i = 0;
    while i < 256 {
        let mut c = (i as u32) << 24;
        let mut k = 0;
        while k < 8 {
            c = if c & 0x8000_0000 != 0 { (c << 1) ^ 0x04c1_1db7 } else { c << 1 };
            k += 1;
        }
        t[0][i] = c;
        i += 1;
    }
    let mut n = 1;
    while n < 8 {
        let mut i = 0;
        while i < 256 {
            let c = t[n - 1][i];
            t[n][i] = (c << 8) ^ t[0][(c >> 24) as usize];
            i += 1;
        }
        n += 1;
    }
    t
};

fn crc_update(mut crc: u32, bytes: &[u8]) -> u32 {
    let mut chunks = bytes.chunks_exact(8);
    for c in &mut chunks {
        let x = crc ^ u32::from_be_bytes([c[0], c[1], c[2], c[3]]);
        crc = CRC[7][(x >> 24) as usize]
            ^ CRC[6][(x >> 16 & 255) as usize]
            ^ CRC[5][(x >> 8 & 255) as usize]
            ^ CRC[4][(x & 255) as usize]
            ^ CRC[3][c[4] as usize]
            ^ CRC[2][c[5] as usize]
            ^ CRC[1][c[6] as usize]
            ^ CRC[0][c[7] as usize];
    }
    for &b in chunks.remainder() {
        crc = (crc << 8) ^ CRC[0][((crc >> 24) as u8 ^ b) as usize];
    }
    crc
}

#[derive(Clone, Copy, Default)]
struct Cursor {
    pos: usize,
    buf: u64,
    count: u32,
}

struct Bits<'a> {
    data: &'a [u8],
    at: Cursor,
}

impl Bits<'_> {
    /// Danach liegen mindestens 32 Bits bereit, solange genug Eingabe da ist.
    #[inline(always)]
    fn refill(&mut self) {
        if self.at.count > 32 {
            return;
        }
        if let Some(b) = self.data.get(self.at.pos..self.at.pos + 4) {
            self.at.buf = self.at.buf << 32 | u32::from_be_bytes([b[0], b[1], b[2], b[3]]) as u64;
            self.at.pos += 4;
            self.at.count += 32;
        } else {
            while self.at.count <= 32 && self.at.pos < self.data.len() {
                self.at.buf = self.at.buf << 8 | self.data[self.at.pos] as u64;
                self.at.pos += 1;
                self.at.count += 8;
            }
        }
    }

    /// Die naechsten `n` Bits (hoechstens 32).
    fn bits(&mut self, n: u32) -> Res<u32> {
        self.refill();
        if self.at.count < n {
            return Err(Short);
        }
        self.at.count -= n;
        Ok((self.at.buf >> self.at.count & ((1 << n) - 1)) as u32)
    }
}

struct Table {
    limit: [i32; MAX_CODE_LEN + 2],
    base: [i32; MAX_CODE_LEN + 2],
    perm: [u16; 258],
    size: usize,
    min_len: usize,
    /// Je `FAST_BITS` Bits Vorschau: Symbol << 5 | Codelaenge, 0 = laengerer Code.
    fast: [u16; 1 << FAST_BITS],
}

impl Table {
    fn new(lengths: &[u8]) -> Table {
        let min_len = lengths.iter().copied().min().unwrap_or(1) as usize;
        let max_len = lengths.iter().copied().max().unwrap_or(1) as usize;
        let mut perm = [0u16; 258];
        let mut size = 0;
        for l in min_len..=max_len {
            for (s, &len) in lengths.iter().enumerate() {
                if len as usize == l {
                    perm[size] = s as u16;
                    size += 1;
                }
            }
        }
        let mut base = [0i32; MAX_CODE_LEN + 2];
        let mut limit = [-1i32; MAX_CODE_LEN + 2];
        for &len in lengths {
            base[len as usize + 1] += 1;
        }
        for i in 1..base.len() {
            base[i] += base[i - 1];
        }
        let mut vec = 0i32;
        for l in min_len..=max_len {
            vec = vec.wrapping_add(base[l + 1] - base[l]);
            limit[l] = vec.wrapping_sub(1);
            vec = vec.wrapping_shl(1);
        }
        for l in min_len + 1..=max_len {
            base[l] = limit[l - 1].wrapping_add(1).wrapping_shl(1).wrapping_sub(base[l]);
        }
        let mut fast = [0u16; 1 << FAST_BITS];
        let (mut code, mut at) = (0usize, 0usize);
        for l in min_len..=max_len.min(FAST_BITS as usize) {
            while at < size && lengths[perm[at] as usize] as usize == l {
                let from = code << (FAST_BITS as usize - l);
                let to = from + (1 << (FAST_BITS as usize - l));
                // Ueberbuchte Codes einer kaputten Datei passen nicht mehr in die Tabelle.
                if to <= fast.len() {
                    fast[from..to].fill(perm[at] << 5 | l as u16);
                }
                at += 1;
                code += 1;
            }
            code <<= 1;
        }
        Table { limit, base, perm, size, min_len, fast }
    }

    /// Ein Symbol, dessen Code laenger als `FAST_BITS` ist oder am Ende der Eingabe steht.
    #[cold]
    #[inline(never)]
    fn slow(&self, bits: &mut Bits) -> Res<usize> {
        let mut len = self.min_len;
        let mut code = bits.bits(len as u32)? as i32;
        while code > self.limit[len] {
            len += 1;
            if len > MAX_CODE_LEN {
                return Err(Damaged);
            }
            code = code << 1 | bits.bits(1)? as i32;
        }
        let at = code.wrapping_sub(self.base[len]) as usize;
        if at < self.size { Ok(self.perm[at] as usize) } else { Err(Damaged) }
    }
}

/// Reihenfolge der zuletzt benutzten Bytes. Demos sind kaum packbar, die Wege sind lang: 16 Bytes je Schritt.
#[repr(align(16))]
struct Recent([u8; 256]);

impl Recent {
    #[inline(always)]
    fn take(&mut self, i: u8) -> u8 {
        let value = self.0[i as usize];
        let p = self.0.as_mut_ptr() as *mut v128;
        // Sicher: i / 16 <= 15, also bleiben alle Zugriffe in den 256 Bytes.
        unsafe {
            let mut carry = u8x16_splat(value);
            let last = (i >> 4) as usize;
            for c in 0..last {
                let old = v128_load(p.add(c));
                v128_store(p.add(c), i8x16_shuffle::<15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(carry, old));
                carry = old;
            }
            let old = v128_load(p.add(last));
            let new = i8x16_shuffle::<15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(carry, old);
            let keep = u8x16_gt(u8x16(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15), u8x16_splat(i & 15));
            v128_store(p.add(last), v128_bitselect(old, new, keep));
        }
        value
    }
}

/// Ein gelesener Block auf dem Weg zur Ausgabe.
#[derive(Default)]
struct Block {
    /// Unten das Byte, darueber die Stelle des naechsten.
    chain: Vec<u32>,
    scratch: Vec<u8>,
    raw: Vec<u8>,
    len: usize,
    crc: u32,
}

impl Block {
    fn read(&mut self, bits: &mut Bits, max: usize) -> Res<()> {
        self.crc = bits.bits(32)?;
        if bits.bits(1)? != 0 {
            return Err(Outdated);
        }
        let origin = bits.bits(24)? as usize;

        // Welche Bytes kommen im Block vor?
        let mut recent = Recent([0; 256]);
        let mut symbols = 0;
        let used = bits.bits(16)?;
        for i in 0..16 {
            if used & 0x8000 >> i == 0 {
                continue;
            }
            let row = bits.bits(16)?;
            for j in 0..16 {
                if row & 0x8000 >> j != 0 {
                    recent.0[symbols] = (i * 16 + j) as u8;
                    symbols += 1;
                }
            }
        }
        if symbols == 0 {
            return Err(Damaged);
        }
        let alphabet = symbols + 2;

        let groups = bits.bits(3)? as usize;
        let n_selectors = bits.bits(15)? as usize;
        if !(2..=6).contains(&groups) || n_selectors < 1 {
            return Err(Damaged);
        }
        let mut order = [0u8, 1, 2, 3, 4, 5];
        let mut selectors = Vec::with_capacity(n_selectors);
        for _ in 0..n_selectors {
            let mut j = 0;
            while bits.bits(1)? == 1 {
                j += 1;
                if j >= groups {
                    return Err(Damaged);
                }
            }
            order[..=j].rotate_right(1);
            selectors.push(order[0]);
        }

        let mut tables = Vec::with_capacity(groups);
        let mut lengths = [0u8; 258];
        for _ in 0..groups {
            let mut len = bits.bits(5)?;
            for slot in &mut lengths[..alphabet] {
                loop {
                    if len < 1 || len as usize > MAX_CODE_LEN {
                        return Err(Damaged);
                    }
                    if bits.bits(1)? == 0 {
                        break;
                    }
                    if bits.bits(1)? == 1 { len -= 1 } else { len += 1 }
                }
                *slot = len as u8;
            }
            tables.push(Table::new(&lengths[..alphabet]));
        }

        // Symbole lesen: RUNA/RUNB-Laeufe und Move-to-front.
        if self.chain.len() < max {
            self.chain = vec![0; max];
            self.scratch = vec![0; LANES * max];
            self.raw = vec![0; max];
        }
        let chain = &mut self.chain[..max];
        let mut counts = [0u32; 256];
        let end = alphabet - 1;
        let (mut len, mut run, mut pow) = (0usize, 0usize, 1usize);
        'block: {
            for &s in &selectors {
                let table = &tables[s as usize];
                for _ in 0..GROUP_SIZE {
                    bits.refill();
                    let hit = if bits.at.count >= FAST_BITS {
                        table.fast[(bits.at.buf >> (bits.at.count - FAST_BITS)) as usize & ((1 << FAST_BITS) - 1)]
                    } else {
                        0
                    };
                    let symbol = if hit != 0 {
                        bits.at.count -= (hit & 31) as u32;
                        (hit >> 5) as usize
                    } else {
                        table.slow(bits)?
                    };
                    if symbol <= 1 {
                        run += (symbol + 1) * pow;
                        pow <<= 1;
                        if run > max {
                            return Err(Damaged);
                        }
                        continue;
                    }
                    if run > 0 {
                        let b = recent.0[0];
                        chain.get_mut(len..len + run).ok_or(Damaged)?.fill(b as u32);
                        counts[b as usize] += run as u32;
                        len += run;
                        run = 0;
                        pow = 1;
                    }
                    if symbol == end {
                        break 'block;
                    }
                    let b = recent.take((symbol - 1) as u8);
                    *chain.get_mut(len).ok_or(Damaged)? = b as u32;
                    counts[b as usize] += 1;
                    len += 1;
                }
            }
            return Err(Damaged);
        }
        if origin >= len {
            return Err(Damaged);
        }

        // Burrows-Wheeler rueckwaerts: Kette aufbauen.
        let chain = &mut chain[..len];
        let mut sum = 0;
        for c in &mut counts {
            let n = *c;
            *c = sum;
            sum += n;
        }
        for i in 0..len {
            let b = (chain[i] & 0xff) as usize;
            let to = counts[b];
            counts[b] = to + 1;
            chain[to as usize] |= (i as u32) << 8;
        }
        self.len = len;
        let start = (chain[origin] >> 8) as usize;
        unwind(chain, start, &mut self.scratch, &mut self.raw);
        Ok(())
    }
}

/// Ein Stueck der Kette: liegt in `scratch[from..to]`, danach geht es bei Stelle `next` weiter.
#[derive(Clone, Copy, Default)]
struct Piece {
    from: usize,
    to: usize,
    next: usize,
}

/// Verfolgt die Kette ab `start` und schreibt ihre Bytes nach `raw`.
fn unwind(chain: &mut [u32], start: usize, scratch: &mut [u8], raw: &mut [u8]) {
    let len = chain.len();
    let grid = (len / 512).clamp(1, PIECES - 1);
    let mut starts = Vec::with_capacity(PIECES);
    starts.push(start);
    starts.extend((0..grid).map(|i| i * (len / grid)).filter(|&p| p != start));
    for &p in &starts {
        chain[p] |= PIECE;
    }
    let mut pieces = vec![Piece::default(); starts.len()];

    // Jede Stelle gehoert zu genau einem Stueck, also braucht keine Spur mehr als `len` Bytes Platz.
    let mut place = [0usize; LANES];
    let mut to = [0usize; LANES];
    let mut piece = [0usize; LANES];
    let mut waiting = 0;
    let mut active = 0;
    while active < LANES && waiting < starts.len() {
        to[active] = active * len;
        pieces[waiting].from = to[active];
        piece[active] = waiting;
        // Den ersten Schritt selbst gehen, sonst endete das Stueck an seinem eigenen Kennzeichen.
        let entry = chain[starts[waiting]] & !PIECE;
        scratch[to[active]] = entry as u8;
        to[active] += 1;
        place[active] = (entry >> 8) as usize;
        waiting += 1;
        active += 1;
    }
    while active > 0 {
        let mut n = 0;
        while n < active {
            let mut entry = chain[place[n]];
            if entry & PIECE != 0 {
                let done = &mut pieces[piece[n]];
                done.to = to[n];
                done.next = place[n];
                if waiting == starts.len() {
                    active -= 1;
                    place[n] = place[active];
                    to[n] = to[active];
                    piece[n] = piece[active];
                    continue;
                }
                piece[n] = waiting;
                pieces[waiting].from = to[n];
                entry = chain[starts[waiting]] & !PIECE;
                waiting += 1;
            }
            scratch[to[n]] = entry as u8;
            to[n] += 1;
            place[n] = (entry >> 8) as usize;
            n += 1;
        }
    }

    // Bei sich wiederholenden Daten zerfaellt die Kette in gleiche Kreise; dann wird einer mehrfach durchlaufen.
    let mut done = 0;
    let mut at = 0;
    while done < len {
        let p = pieces[at];
        let n = (p.to - p.from).min(len - done);
        raw[done..done + n].copy_from_slice(&scratch[p.from..p.from + n]);
        done += n;
        at = starts.iter().position(|&s| s == p.next).unwrap_or(0);
    }
}

/// Stand der Ausgabe innerhalb eines Blocks: Lauflaengen der ersten Stufe und Pruefsumme.
struct Writer {
    at: usize,
    last: u8,
    run: u8,
    /// Noch offene Wiederholungen von `last`.
    repeat: usize,
    crc: u32,
}

impl Writer {
    fn new() -> Writer {
        Writer { at: 0, last: 0, run: 0, repeat: 0, crc: !0 }
    }
}

#[derive(PartialEq)]
enum Stage {
    Header,
    Blocks,
    Done,
}

pub struct Decoder {
    input: Vec<u8>,
    at: Cursor,
    ended: bool,
    stage: Stage,
    block_max: usize,
    stream_crc: u32,
    block: Block,
    /// `block` ist gelesen und noch nicht ganz ausgegeben.
    ready: bool,
    writer: Writer,
    out: Vec<u8>,
    out_len: usize,
}

impl Decoder {
    /// Liest den naechsten Kopf, Block oder Streamschluss. `Ok(true)`: `block` ist gefuellt.
    fn read(&mut self) -> Res<bool> {
        let mut bits = Bits { data: &self.input, at: self.at };
        if self.stage == Stage::Header {
            if self.ended && bits.at.pos >= bits.data.len() && bits.at.count < 8 {
                if self.block_max == 0 {
                    return Err(Empty);
                }
                self.stage = Stage::Done;
                return Ok(false);
            }
            let head = bits.bits(32)?;
            let level = (head & 255).wrapping_sub(0x30);
            if head >> 8 != 0x425a68 || !(1..=9).contains(&level) {
                if self.block_max == 0 {
                    return Err(NotBzip2);
                }
                // Muell hinter dem letzten Stream wird ignoriert.
                self.stage = Stage::Done;
                return Ok(false);
            }
            self.block_max = self.block_max.max(level as usize * 100_000);
            self.stream_crc = 0;
            self.stage = Stage::Blocks;
            self.at = bits.at;
            return Ok(false);
        }
        let magic = (bits.bits(24)?, bits.bits(24)?);
        if magic == (0x177245, 0x385090) {
            if bits.bits(32)? != self.stream_crc {
                return Err(Checksum);
            }
            // Auf das naechste Byte springen; dort kann ein weiterer Stream folgen.
            bits.at.count -= bits.at.count & 7;
            self.stage = Stage::Header;
            self.at = bits.at;
            return Ok(false);
        }
        if magic != (0x314159, 0x265359) {
            return Err(Damaged);
        }
        let block = &mut self.block;
        block.read(&mut bits, self.block_max)?;
        self.at = bits.at;
        // Die Pruefsumme des Blocks selbst wird bei der Ausgabe verglichen.
        self.stream_crc = self.stream_crc.rotate_left(1) ^ block.crc;
        Ok(true)
    }

    /// Schreibt den naechsten Teil des fertigen Blocks nach `out`.
    fn write(&mut self) -> Res<()> {
        let block = &self.block;
        let raw = &block.raw[..block.len];
        let w = &mut self.writer;
        let out = &mut self.out[..];
        let mut o = 0;
        loop {
            if w.repeat > 0 {
                let n = w.repeat.min(out.len() - o);
                out[o..o + n].fill(w.last);
                o += n;
                w.repeat -= n;
            }
            if o == out.len() || w.at == raw.len() {
                break;
            }
            let n = (raw.len() - w.at).min(out.len() - o);
            for (&b, slot) in raw[w.at..w.at + n].iter().zip(&mut out[o..o + n]) {
                w.at += 1;
                if w.run == 4 {
                    w.repeat = b as usize;
                    w.run = 0;
                    break;
                }
                w.run = if b == w.last && w.run > 0 { w.run + 1 } else { 1 };
                w.last = b;
                *slot = b;
                o += 1;
            }
        }
        self.out_len = o;
        w.crc = crc_update(w.crc, &out[..o]);
        if w.at == raw.len() && w.repeat == 0 {
            if !w.crc != block.crc {
                return Err(Checksum);
            }
            *w = Writer::new();
            self.ready = false;
        }
        Ok(())
    }

    fn step(&mut self) -> Res<i32> {
        while !self.ready {
            if self.stage == Stage::Done {
                return Ok(DONE);
            }
            if !self.ended && self.input.len() - self.at.pos < LOOKAHEAD {
                return Ok(NEED_MORE);
            }
            match self.read() {
                Ok(ready) => self.ready = ready,
                Err(Short) if self.ended => return Err(CutOff),
                Err(Short) => return Ok(NEED_MORE),
                Err(e) => return Err(e),
            }
        }
        self.write()?;
        Ok(OUTPUT)
    }
}

#[no_mangle]
pub extern "C" fn bz_new() -> *mut Decoder {
    Box::into_raw(Box::new(Decoder {
        input: Vec::new(),
        at: Cursor::default(),
        ended: false,
        stage: Stage::Header,
        block_max: 0,
        stream_crc: 0,
        block: Block::default(),
        ready: false,
        writer: Writer::new(),
        out: vec![0; OUT_CHUNK],
        out_len: 0,
    }))
}

/// Platz fuer `n` weitere gepackte Bytes. Gelesenes faellt dabei weg, damit der Puffer klein bleibt.
/// # Safety
/// `d` stammt aus `bz_new`; danach muessen genau `n` Bytes an die Adresse geschrieben werden.
#[no_mangle]
pub unsafe extern "C" fn bz_input(d: *mut Decoder, n: usize) -> *mut u8 {
    let d = &mut *d;
    d.input.drain(..d.at.pos);
    d.at.pos = 0;
    let from = d.input.len();
    d.input.resize(from + n, 0);
    d.input.as_mut_ptr().add(from)
}

/// # Safety
/// `d` stammt aus `bz_new`.
#[no_mangle]
pub unsafe extern "C" fn bz_step(d: *mut Decoder, ended: u32) -> i32 {
    let d = &mut *d;
    d.ended = ended != 0;
    d.step().unwrap_or_else(|e| e as i32)
}

/// # Safety
/// `d` stammt aus `bz_new`.
#[no_mangle]
pub unsafe extern "C" fn bz_out(d: *const Decoder) -> *const u8 {
    (*d).out.as_ptr()
}

/// # Safety
/// `d` stammt aus `bz_new`.
#[no_mangle]
pub unsafe extern "C" fn bz_out_len(d: *const Decoder) -> usize {
    (*d).out_len
}
