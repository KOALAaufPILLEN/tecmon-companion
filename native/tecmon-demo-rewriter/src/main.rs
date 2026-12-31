//! TecMon-Demo-Rewriter: tauscht Agenten, Skins, Messer und Handschuhe in einer Kopie einer CS2-Demo.
//!
//! Eigener Code des TecMon Companion (MIT). Nutzt die Bibliothek
//! `source2-demo` (MIT OR Apache-2.0) von Artem Rupasov.
//!
//! Aufrufe:
//!   tecmon-demo-rewriter inspect <demo.dem> <tmp-out.dem>
//!   tecmon-demo-rewriter rewrite <auftrag.json>
//!   tecmon-demo-rewriter econ <demo.dem> <steamid64>   (Prüfhilfe: Skins eines Spielers)

use anyhow::{anyhow, bail, Context as _, Result};
use serde::Deserialize;
use source2_demo::prelude::*;
use source2_demo::proto::{CSvcMsgGameEvent, CSvcMsgGameEventList, EBaseGameEvents};
use source2_demo::writer::*;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fs::File;
use std::io::{BufReader, BufWriter};

mod skins;
mod sticker_spots;

const MODEL_FIELD: &str = "CBodyComponent.m_skeletonInstance.m_modelState.m_hModel";
const BODYGROUP_PREFIX: &str = "CBodyComponent.m_skeletonInstance.m_modelState.m_nBodyGroupChoices.";
const BODYGROUP_LEN: &str = "CBodyComponent.m_skeletonInstance.m_modelState.m_nBodyGroupChoices";
const MESH_FIELD: &str = "CBodyComponent.m_skeletonInstance.m_modelState.m_MeshGroupMask";
const GLOVES_FIELD: &str = "m_EconGloves.m_iItemDefinitionIndex";
const SCALE_FIELD: &str = "CBodyComponent.m_skeletonInstance.m_flScale";
const MATERIAL_FIELD: &str = "CBodyComponent.m_skeletonInstance.m_materialGroup";
/// Rassen: Name im Auftrag, festes Modell, höchste Farbnummer (Materialgruppe).
const CHICKEN_BREEDS: [(&str, &str, u32); 4] = [
    ("catalana", "models/chicken/chicken.vmdl", 12),
    ("polish", "models/chicken/chicken_polish.vmdl", 11),
    ("silkie", "models/chicken/chicken_silkie.vmdl", 8),
    ("chick", "models/chicken/chick.vmdl", 0),
];
/// Attribute der Sticker-IDs je Platz (113, 117, … wie im Item-Schema von CS2).
pub(crate) const STICKER_ID_ATTRIBUTES: [u64; 6] = [113, 117, 121, 125, 129, 133];
const ATTRIBUTE_PREFIX: &str = "m_AttributeManager.m_Item.m_NetworkedDynamicAttributes.m_Attributes";
const ATTRIBUTE_SLOTS: usize = 64;
const RESOURCE_SEED: u64 = 0xEDAB_CDEF;
const MAX_PLAYERS: usize = 10;

/// MurmurHash2 (Austin Appleby, gemeinfrei) wie CS2s `CUtlStringToken`.
/// Die Materialgruppen der Hühner heißen "1", "2", …; 0 = Standard.
pub fn string_token(text: &str) -> u32 {
    let data = text.to_ascii_lowercase().into_bytes();
    const M: u32 = 0x5bd1_e995;
    let mut h: u32 = 0x3141_5926 ^ data.len() as u32;
    let mut chunks = data.chunks_exact(4);
    for c in &mut chunks {
        let mut k = u32::from_le_bytes([c[0], c[1], c[2], c[3]]).wrapping_mul(M);
        k ^= k >> 24;
        h = h.wrapping_mul(M) ^ k.wrapping_mul(M);
    }
    let rest = chunks.remainder();
    if !rest.is_empty() {
        for (i, b) in rest.iter().enumerate() {
            h ^= (*b as u32) << (8 * i);
        }
        h = h.wrapping_mul(M);
    }
    h ^= h >> 13;
    h = h.wrapping_mul(M);
    h ^ (h >> 15)
}

fn coat_token(coat: u32) -> u32 {
    if coat == 0 {
        0
    } else {
        string_token(&coat.to_string())
    }
}

/// MurmurHash64B (Austin Appleby, gemeinfrei) über den kleingeschriebenen Pfad.
/// So bildet CS2 die Ressourcen-ID, die in `m_hModel` steht.
pub fn resource_id(path: &str) -> u64 {
    let data: Vec<u8> = path.replace('\\', "/").to_ascii_lowercase().into_bytes();
    const M: u32 = 0x5bd1_e995;
    const R: u32 = 24;
    let mut h1: u32 = (RESOURCE_SEED as u32) ^ (data.len() as u32);
    let mut h2: u32 = (RESOURCE_SEED >> 32) as u32;
    let word = |i: usize| u32::from_le_bytes([data[i], data[i + 1], data[i + 2], data[i + 3]]);
    let mix = |mut k: u32| {
        k = k.wrapping_mul(M);
        k ^= k >> R;
        k.wrapping_mul(M)
    };
    let mut i = 0;
    let mut rest = data.len();
    while rest >= 8 {
        h1 = h1.wrapping_mul(M) ^ mix(word(i));
        h2 = h2.wrapping_mul(M) ^ mix(word(i + 4));
        i += 8;
        rest -= 8;
    }
    if rest >= 4 {
        h1 = h1.wrapping_mul(M) ^ mix(word(i));
        i += 4;
        rest -= 4;
    }
    if rest > 0 {
        if rest >= 3 {
            h2 ^= (data[i + 2] as u32) << 16;
        }
        if rest >= 2 {
            h2 ^= (data[i + 1] as u32) << 8;
        }
        h2 ^= data[i] as u32;
        h2 = h2.wrapping_mul(M);
    }
    h1 ^= h2 >> 18;
    h1 = h1.wrapping_mul(M);
    h2 ^= h1 >> 22;
    h2 = h2.wrapping_mul(M);
    h1 ^= h2 >> 17;
    h1 = h1.wrapping_mul(M);
    h2 ^= h1 >> 19;
    h2 = h2.wrapping_mul(M);
    ((h1 as u64) << 32) | h2 as u64
}

fn as_u64(value: &FieldValue) -> Option<u64> {
    Some(match value {
        FieldValue::Unsigned8(v) => *v as u64,
        FieldValue::Unsigned16(v) => *v as u64,
        FieldValue::Unsigned32(v) => *v as u64,
        FieldValue::Unsigned64(v) => *v,
        FieldValue::Signed8(v) => *v as u64,
        FieldValue::Signed16(v) => *v as u64,
        FieldValue::Signed32(v) => *v as u64,
        FieldValue::Signed64(v) => *v as u64,
        FieldValue::Boolean(v) => *v as u64,
        _ => return None,
    })
}

fn prop(entity: &Entity, name: &str) -> Option<u64> {
    entity.get_property(name).ok().and_then(as_u64)
}

/// SteamID64 des Spielers zu einem Pawn, als Text.
fn pawn_steamid(ctx: &Context, pawn: &Entity) -> Option<String> {
    let handle = prop(pawn, "m_hController")? as usize;
    let controller = ctx.entities().get_by_handle(handle).ok()?;
    let id = prop(controller, "m_steamID")?;
    (id > 76_561_197_960_265_728).then(|| id.to_string())
}

// ---------------------------------------------------------------- Auftrag

#[derive(Deserialize)]
struct Request {
    /// Demo, die umgeschrieben wird (z. B. die Ausgabe des Skin-Tauschs).
    input: String,
    output: String,
    /// Unveränderte Original-Demo zum Lernen der Bodygroups (optional).
    #[serde(default)]
    learn: Option<String>,
    /// Lokale Datei mit gelernten Bodygroups aus früheren Demos (optional).
    #[serde(default)]
    looks_cache: Option<String>,
    /// Pfade aller bekannten Agenten-Modelle: Handschuh-Bodygroup verwandter Modelle nutzen.
    #[serde(default)]
    known_models: Vec<String>,
    players: Vec<PlayerRequest>,
    #[serde(default)]
    scenes: Vec<Scene>,
}

#[derive(Deserialize, Clone)]
struct Scene {
    steamid: String,
    start: u32,
    end: u32,
}

#[derive(Deserialize)]
struct PlayerRequest {
    steamid: String,
    #[serde(default)]
    t: Option<String>,
    #[serde(default)]
    ct: Option<String>,
    /// Versuch „Huhn-Modus“: Spieler als Huhn mit dieser Größe (0.25 bis 4).
    #[serde(default)]
    chicken: Option<f32>,
    /// Rasse aus `CHICKEN_BREEDS` (ohne Angabe "catalana").
    #[serde(default)]
    chicken_breed: Option<String>,
    /// Farbe = Nummer der Materialgruppe (0 = Standard).
    #[serde(default)]
    chicken_coat: Option<u32>,
    /// Handschuhe kommen erst danach per Skin-Tausch dazu: Aussehen „mit Handschuhen“ wählen.
    #[serde(default)]
    force_gloves: bool,
    /// Waffen (Item-Definition) mit getauschtem Skin: Sticker der echten Waffe entfernen.
    #[serde(default)]
    clear_stickers: Vec<u32>,
    /// Skin-Tausch: Waffen-Skins, Messer und Handschuhe dieses Spielers.
    #[serde(default)]
    skins: Vec<SkinRequest>,
}

#[derive(Deserialize, Clone)]
struct SkinRequest {
    /// "weapon", "knife" oder "glove".
    kind: String,
    /// Waffe: Item-Definition der echten Waffe. Messer/Handschuh: neues Modell.
    def: u32,
    /// Nur Messer/Handschuh: "t" oder "ct"; ohne Angabe beide Seiten.
    #[serde(default)]
    side: Option<String>,
    paint_kit: u32,
    seed: u32,
    wear: f32,
    /// Nur Waffen: 1 = altes Waffenmodell, 0 = neues.
    #[serde(default)]
    legacy: Option<u8>,
    /// Nur Waffen: gewählte Sticker auf den Plätzen 1 bis 5 (0 = leer, skin-sticker-pick-v1).
    #[serde(default)]
    stickers: Option<[u32; 5]>,
}

#[derive(Clone, Copy)]
struct Chicken {
    scale: f32,
    model: u64,
    material: u32,
}

fn valid_model(path: &str) -> Result<String> {
    let p = path.replace('\\', "/").to_ascii_lowercase();
    let ok = (p.starts_with("agents/models/") || p.starts_with("characters/models/"))
        && p.ends_with(".vmdl")
        && p.len() < 128
        && p.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b"/_.-".contains(&b))
        && !p.contains("..");
    if !ok {
        bail!("ungültiger Modellpfad: {path}");
    }
    Ok(p)
}

/// Mesh-Maske für unbekannte Modelle ohne Angaben zur Reihenfolge.
fn mesh_from(bodygroups: &[i32], known: Option<&Look>) -> u64 {
    match known {
        Some(base) if base.bodygroups.len() == bodygroups.len() => {
            let mut mesh = base.mesh;
            for (i, (&old, &new)) in base.bodygroups.iter().zip(bodygroups).enumerate() {
                if old != new && (0..2).contains(&old) && (0..2).contains(&new) {
                    mesh &= !(1u64 << (2 * i as u32 + old as u32));
                    mesh |= 1u64 << (2 * i as u32 + new as u32);
                }
            }
            mesh
        }
        _ => bodygroups
            .iter()
            .enumerate()
            .filter(|(i, _)| *i < 32)
            .map(|(i, &c)| 1u64 << (2 * i as u32 + c.clamp(0, 1) as u32))
            .sum(),
    }
}

/// Ordner eines Agenten-Modells ("agents/models/ctm_st6/"): gleiche Ordner, gleicher Aufbau.
fn model_family(path: &str) -> &str {
    path.rfind('/').map_or(path, |i| &path[..=i])
}

/// Stelle der Handschuh-Bodygroup aus bekannten Werten: wo „mit Handschuhen“ 1 und
/// „ohne“ 0 ist (oder, ohne „ohne“-Wert, die einzige 1).
fn glove_slot_of(kinds: &BTreeMap<String, Look>) -> Option<usize> {
    let with = kinds.get("gloves")?;
    let slots: Vec<usize> = match kinds.get("plain") {
        Some(plain) if plain.bodygroups.len() == with.bodygroups.len() => (0..with.bodygroups.len())
            .filter(|&i| with.bodygroups[i] == 1 && plain.bodygroups[i] == 0)
            .collect(),
        _ => (0..with.bodygroups.len()).filter(|&i| with.bodygroups[i] == 1).collect(),
    };
    (slots.len() == 1).then(|| slots[0])
}

/// Handschuh-Bodygroup eines unbekannten Modells, abgeleitet von einem bekannten
/// Modell aus demselben Ordner mit gleich vielen Bodygroups. `paths`: Modell-ID -> Pfad.
pub fn family_glove_slot(looks: &Looks, paths: &HashMap<u64, String>, model: u64, len: usize) -> Option<usize> {
    let family = model_family(paths.get(&model)?);
    let mut found = None;
    for (id, path) in paths {
        if *id == model || model_family(path) != family {
            continue;
        }
        let Some(kinds) = looks.get(&format!("{id:016x}")) else { continue };
        if kinds.values().any(|l| l.bodygroups.len() != len) {
            continue;
        }
        match (glove_slot_of(kinds), found) {
            (Some(slot), None) => found = Some(slot),
            (Some(slot), Some(other)) if slot != other => return None,
            _ => {}
        }
    }
    found
}

/// Die Perspektivgruppe hat vier Varianten, das Kit zwei. Auch innerhalb der
/// FBI-Familie variiert die Reihenfolge. Die Originalmaske zeigt, wo das Kit
/// sitzt. Bei noch unbekannten Modellen hilft der geprüfte Modellname.
fn agent_layout(looks: &Looks, model: u64, path: Option<&String>) -> Option<(usize, usize)> {
    if let Some(kinds) = looks.get(&format!("{model:016x}")) {
        for look in kinds.values() {
            match (look.bodygroups.as_slice(), look.mesh) {
                ([_], 1 | 2) => return Some((1, 0)),
                ([_, _], 17 | 18 | 33 | 34) => return Some((2, 0)),
                ([_, _], 5 | 6 | 9 | 10) => return Some((2, 1)),
                _ => {}
            }
        }
    }
    let file = path?.rsplit('/').next()?;
    if file.starts_with("tm_") {
        Some((1, 0))
    } else if file == "ctm_fbi_variantb.vmdl" || file.starts_with("ctm_sas") || file.starts_with("ctm_swat_") {
        Some((2, 1))
    } else if matches!(file, "ctm_fbi_variantf.vmdl" | "ctm_fbi_variantg.vmdl" | "ctm_fbi_varianth.vmdl")
        || ["ctm_st6_", "ctm_gendarmerie_", "ctm_diver_"].iter().any(|prefix| file.starts_with(prefix))
    {
        Some((2, 0))
    } else {
        None
    }
}

fn equipped_look((len, slot): (usize, usize), gloves: bool, kit: bool) -> Look {
    let mut bodygroups = vec![0; len];
    bodygroups[slot] = gloves as i32;
    let mut mesh = 1u64 << (slot * 2 + gloves as usize);
    if len == 2 {
        bodygroups[1 - slot] = kit as i32;
        mesh |= 1u64 << (if slot == 0 { 4 } else { 0 } + kit as usize);
    }
    Look { bodygroups, mesh }
}

/// Wie soll ein Modell mit oder ohne Handschuhe aussehen? `exact` ist
/// false, wenn geschätzt werden musste. `slot`: Handschuh-Bodygroup aus
/// einem verwandten Modell (`family_glove_slot`), sonst die letzte.
pub fn wanted_look(looks: &Looks, model: u64, gloves: bool, fallback_len: usize, slot: Option<usize>) -> (Look, bool) {
    let entry = looks.get(&format!("{model:016x}"));
    let want = if gloves { "gloves" } else { "plain" };
    let other = if gloves { "plain" } else { "gloves" };
    if let Some(look) = entry.and_then(|e| e.get(want)) {
        return (look.clone(), true);
    }
    let set_glove = |bodygroups: &mut Vec<i32>| {
        // Ohne Hinweis: die letzte Bodygroup (Professionals [1], FBI [0, 1]); SEAL/ST6 hat sie vorn.
        let at = slot.filter(|&i| i < bodygroups.len()).unwrap_or(bodygroups.len().saturating_sub(1));
        if let Some(value) = bodygroups.get_mut(at) {
            *value = 1;
        }
    };
    if let Some(base) = entry.and_then(|e| e.get(other)) {
        let mut bodygroups = base.bodygroups.clone();
        if gloves {
            set_glove(&mut bodygroups);
        } else {
            for value in bodygroups.iter_mut() {
                *value = 0;
            }
        }
        let mesh = mesh_from(&bodygroups, Some(base));
        return (Look { bodygroups, mesh }, false);
    }
    let mut bodygroups = vec![0; fallback_len.clamp(1, 4)];
    if gloves {
        set_glove(&mut bodygroups);
    }
    let mesh = mesh_from(&bodygroups, None);
    (Look { bodygroups, mesh }, false)
}

#[derive(Default)]
struct AgentSwap {
    /// SteamID64 -> Team (2 = T, 3 = CT) -> Ressourcen-ID
    models: HashMap<String, HashMap<u64, u64>>,
    /// SteamID64 -> Huhn (Größe, Rasse, Farbe)
    chickens: HashMap<String, Chicken>,
    /// SteamID64 der Spieler, die später Handschuhe per Skin-Tausch bekommen.
    gloves: BTreeSet<String>,
    /// SteamID64 -> Waffen, deren Sticker entfernt werden.
    stickers: HashMap<String, BTreeSet<u64>>,
    /// Waffen ohne ihre echten Sticker: "SteamID:Definition".
    sticker_weapons: BTreeSet<String>,
    /// SteamID64 -> Skins (Waffen, Messer, Handschuhe).
    skins: HashMap<String, skins::PlayerSkins>,
    /// Getauschte Teile: "SteamID:Art:Definition".
    swapped: BTreeSet<String>,
    /// Echte Handschuhe je Spieler und Team, für Seiten ohne Handschuh-Wunsch.
    glove_originals: skins::GloveOriginals,
    /// Eine konkrete Waffe (Index und Seriennummer) bekommt ab ihrer
    /// Erzeugung durchgehend die Auswahl ihres Trägers in der Aufnahme.
    recorded: HashMap<u32, RecordedItem>,
    scoped: bool,
    /// Aufbau des Ereignisses `player_death` aus der Ereignisliste der Demo.
    death: Option<DeathKeys>,
    /// Killfeed-Einträge, deren Messer angepasst wurde.
    killfeed: usize,
    looks: Looks,
    /// Modell-ID -> Pfad (gewünschte Agenten und `known_models`), für verwandte Modelle.
    paths: HashMap<u64, String>,
    changed: BTreeMap<String, usize>,
    guessed: BTreeSet<String>,
}

/// Lage der Schlüssel im Ereignis `player_death` (Reihenfolge aus der Ereignisliste).
#[derive(Clone, Copy, Default)]
struct DeathKeys {
    id: i32,
    weapon: usize,
    itemid: Option<usize>,
    faux: Option<usize>,
    attacker: Option<usize>,
    attacker_pawn: Option<usize>,
}

fn death_keys(list: &CSvcMsgGameEventList) -> Option<DeathKeys> {
    let d = list.descriptors.iter().find(|d| d.name() == "player_death")?;
    let at = |name: &str| d.keys.iter().position(|k| k.name() == name);
    Some(DeathKeys {
        id: d.eventid(),
        weapon: at("weapon")?,
        itemid: at("weapon_itemid"),
        faux: at("weapon_fauxitemid"),
        attacker: at("attacker"),
        attacker_pawn: at("attacker_pawn"),
    })
}

/// SteamID64 und Seite (0 = T, 1 = CT) des Angreifers: über seinen Pawn, sonst über den Controller-Slot.
fn attacker_of(ctx: &Context, keys: &DeathKeys, ev: &CSvcMsgGameEvent) -> Option<(String, usize)> {
    let side = |team| match team {
        2 => Some(0),
        3 => Some(1),
        _ => None,
    };
    if let Some(pawn) = keys
        .attacker_pawn
        .and_then(|i| ev.keys.get(i))
        .and_then(|k| ctx.entities().get_by_handle(k.val_long() as u32 as usize).ok())
    {
        if let (Some(id), Some(team)) = (pawn_steamid(ctx, pawn), prop(pawn, "m_iTeamNum")) {
            return Some((id, side(team)?));
        }
    }
    let slot = keys.attacker.and_then(|i| ev.keys.get(i))?.val_short();
    let controller = ctx.entities().get_by_index(slot as usize + 1).ok()?;
    if controller.class().name() != "CCSPlayerController" {
        return None;
    }
    let id = prop(controller, "m_steamID")?;
    (id > 76_561_197_960_265_728).then_some(())?;
    Some((id.to_string(), side(prop(controller, "m_iTeamNum")?)?))
}

/// Gewünschte Werte für einen Pawn: Feldname -> Wert.
/// `gloves_hint`: trägt der Pawn nach dem Skin-Tausch Econ-Handschuhe (sonst aus der Demo).
fn wanted_fields(swap: &mut AgentSwap, ctx: &Context, entity: &Entity, gloves_hint: Option<bool>) -> Option<Vec<(String, FieldValue)>> {
    let steamid = pawn_steamid(ctx, entity)?;
    let team = prop(entity, "m_iTeamNum")?;
    if team != 2 && team != 3 {
        return None;
    }
    if let Some(&chicken) = swap.chickens.get(&steamid) {
        // Huhn: eigenes Modell, alle Meshes sichtbar, wie die Hühner auf der Karte.
        return Some(vec![
            (MODEL_FIELD.to_string(), FieldValue::Unsigned64(chicken.model)),
            (MATERIAL_FIELD.to_string(), FieldValue::Unsigned32(chicken.material)),
            (MESH_FIELD.to_string(), FieldValue::Unsigned64(u64::MAX)),
            (BODYGROUP_LEN.to_string(), FieldValue::Unsigned32(1)),
            (format!("{BODYGROUP_PREFIX}0000"), FieldValue::Signed32(0)),
            (SCALE_FIELD.to_string(), FieldValue::Float(chicken.scale)),
        ]);
    }
    let player = swap.models.get(&steamid)?;
    let current = prop(entity, MODEL_FIELD).filter(|m| *m != 0)?;
    let model = player.get(&team).copied().unwrap_or(current);
    let gloves = swap.gloves.contains(&steamid) || gloves_hint.unwrap_or_else(|| prop(entity, GLOVES_FIELD).unwrap_or(0) != 0);
    let len = prop(entity, BODYGROUP_LEN).unwrap_or(1) as usize;
    let (look, exact) = if let Some(layout) = agent_layout(&swap.looks, model, swap.paths.get(&model)) {
        let kit = prop(entity, "m_pItemServices.m_bHasDefuser") == Some(1);
        (equipped_look(layout, gloves, kit), true)
    } else {
        let slot = family_glove_slot(&swap.looks, &swap.paths, model, len);
        wanted_look(&swap.looks, model, gloves, len, slot)
    };
    if !exact {
        swap.guessed.insert(format!("{model:016x}"));
    }
    let mut fields = vec![
        (MODEL_FIELD.to_string(), FieldValue::Unsigned64(model)),
        (MESH_FIELD.to_string(), FieldValue::Unsigned64(look.mesh)),
        (BODYGROUP_LEN.to_string(), FieldValue::Unsigned32(look.bodygroups.len() as u32)),
    ];
    for (slot, value) in look.bodygroups.iter().enumerate() {
        fields.push((format!("{BODYGROUP_PREFIX}{slot:04}"), FieldValue::Signed32(*value)));
    }
    Some(fields)
}

/// SteamID64 des ersten Besitzers einer Waffe, als Text.
fn weapon_owner(entity: &Entity) -> Option<String> {
    let low = prop(entity, "m_OriginalOwnerXuidLow")?;
    let high = prop(entity, "m_OriginalOwnerXuidHigh")?;
    let id = (high << 32) | (low & 0xFFFF_FFFF);
    (id > 76_561_197_960_265_728).then(|| id.to_string())
}

const fn is_weapon_class(name: &str) -> bool {
    let b = name.as_bytes();
    // CS2-Waffenklassen: CWeapon…, CAK47, CDEagle, CKnife … ; die Prüfung auf das Besitzerfeld folgt.
    b.len() > 1 && b[0] == b'C'
}

/// Wert einer Sticker-ID (wird beim Entfernen der Sticker auf 0 gesetzt); für `compare`.
fn is_sticker_value(entity: &Entity, field: &str) -> bool {
    let Some(rest) = field.strip_prefix(ATTRIBUTE_PREFIX).and_then(|r| r.strip_prefix('.')) else {
        return false;
    };
    let Some((slot, name)) = rest.split_once('.') else {
        return false;
    };
    (name == "m_iRawValue32" || name == "m_flInitialValue")
        && prop(entity, &format!("{ATTRIBUTE_PREFIX}.{slot}.m_iAttributeDefinitionIndex"))
            .is_some_and(|d| STICKER_ID_ATTRIBUTES.contains(&d))
}

/// Sticker-ID-Werte einer Waffe, die auf 0 (kein Sticker) gesetzt werden sollen.
fn sticker_fields(swap: &AgentSwap, entity: &Entity, owner: &str) -> Vec<(String, FieldValue)> {
    if swap.stickers.is_empty() {
        return Vec::new();
    }
    let Some(definition) = prop(entity, "m_AttributeManager.m_Item.m_iItemDefinitionIndex") else {
        return Vec::new();
    };
    if !swap.stickers.get(owner).is_some_and(|set| set.contains(&definition)) {
        return Vec::new();
    }
    // Gewählte Sticker ersetzen die echten vollständig (`sticker_wishes` in skins.rs).
    if skins::picked_stickers(&swap.skins, owner, definition) {
        return Vec::new();
    }
    let count = (prop(entity, ATTRIBUTE_PREFIX).unwrap_or(ATTRIBUTE_SLOTS as u64) as usize).min(ATTRIBUTE_SLOTS);
    let mut out = Vec::new();
    for slot in 0..count {
        let base = format!("{ATTRIBUTE_PREFIX}.{slot:04}");
        let Some(attribute) = prop(entity, &format!("{base}.m_iAttributeDefinitionIndex")) else {
            continue;
        };
        if !STICKER_ID_ATTRIBUTES.contains(&attribute) {
            continue;
        }
        out.push((format!("{base}.m_iRawValue32"), FieldValue::Float(0.0)));
        out.push((format!("{base}.m_flInitialValue"), FieldValue::Float(0.0)));
    }
    out
}

/// Felder, die beim Pawn geändert werden dürfen.
fn pawn_field(name: &str) -> bool {
    name.starts_with("CBodyComponent.m_skeletonInstance.m_modelState.m_")
        || name == SCALE_FIELD
        || name == MATERIAL_FIELD
        || name.starts_with("m_EconGloves.")
        || name == "m_nEconGlovesChanged"
}

#[derive(Clone, Debug)]
struct RecordedItem {
    steamid: String,
    def: u64,
    team: u64,
}

impl AgentSwap {
    fn wants_killfeed(&self) -> bool {
        self.skins.values().any(|p| p.knife.iter().any(Option::is_some))
    }

    /// Killfeed: Bei Messer-Kills eines Spielers mit getauschtem Messer zeigt `player_death`
    /// das neue Messer (Waffenname, Item-ID, Faux-ID). Sonst bleibt das Ereignis unverändert.
    fn killfeed_event(&mut self, ctx: &Context, payload: &[u8]) -> Option<Vec<u8>> {
        let keys = self.death?;
        let mut ev = CSvcMsgGameEvent::decode(payload).ok()?;
        if ev.eventid() != keys.id {
            return None;
        }
        let weapon = String::from_utf8_lossy(ev.keys.get(keys.weapon)?.val_string()).into_owned();
        if !skins::is_knife_kill(&weapon) {
            return None;
        }
        let (steamid, side) = attacker_of(ctx, &keys, &ev)?;
        let paint = self.skins.get(&steamid)?.knife[side]?;
        let name = skins::killfeed_name(paint.def)?;
        ev.keys[keys.weapon].val_string = Some(name.as_bytes().to_vec());
        if let Some(k) = keys.itemid.and_then(|i| ev.keys.get_mut(i)) {
            k.val_string = Some(paint.item_id.to_string().into_bytes());
        }
        if let Some(k) = keys.faux.and_then(|i| ev.keys.get_mut(i)) {
            k.val_string = Some(skins::faux_item_id(&paint).to_string().into_bytes());
        }
        self.killfeed += 1;
        Some(ev.encode_to_vec())
    }

    fn wants_weapons(&self) -> bool {
        !self.stickers.is_empty() || !self.skins.is_empty()
    }

    fn weapon_wanted(&mut self, ctx: &Context, entity: &Entity) -> Vec<(String, FieldValue)> {
        let Some(def) = prop(entity, "m_AttributeManager.m_Item.m_iItemDefinitionIndex") else { return Vec::new() };
        let recorded = self.recorded.get(&entity.handle());
        let Some(owner) = recorded.map(|r| r.steamid.clone()).or_else(|| weapon_owner(entity)) else { return Vec::new() };
        if self.scoped && recorded.is_none() && skins::is_knife(def) {
            return Vec::new();
        }
        let mut out = sticker_fields(self, entity, &owner);
        if !out.is_empty() {
            self.sticker_weapons.insert(format!("{owner}:{def}"));
        }
        if skins::weapon_fields(&self.skins, ctx, entity, &owner, recorded.map(|r| r.team), &mut out) {
            let kind = if skins::is_knife(def) { "messer" } else { "waffe" };
            self.swapped.insert(format!("{owner}:{kind}:{def}"));
        }
        out
    }

    fn pawn_wanted(&mut self, ctx: &Context, entity: &Entity) -> Vec<(String, FieldValue)> {
        // Erst die Handschuhe, dann das passende Agenten-Aussehen dazu.
        let mut gloves = Vec::new();
        let mut hint = None;
        if !self.skins.is_empty() {
            if let (Some(steamid), Some(team)) = (pawn_steamid(ctx, entity), prop(entity, "m_iTeamNum")) {
                if let Some(player) = self.skins.get(&steamid) {
                    hint = skins::glove_fields(player, &steamid, team, entity, &mut self.glove_originals, &mut gloves);
                    if hint.is_some() && player.glove[if team == 2 { 0 } else { 1 }].is_some() {
                        self.swapped.insert(format!("{steamid}:handschuhe:{team}"));
                    }
                }
            }
        }
        let mut out = wanted_fields(self, ctx, entity, hint).unwrap_or_default();
        out.extend(gloves);
        out
    }
}

impl DemoRewriter for AgentSwap {
    // Wird schon beim Registrieren abgefragt, bevor die Skins gesetzt sind: Ereignisse
    // werden darum immer angeboten; ohne getauschte Messer bleibt alles unverändert.
    fn interests(&self) -> RewriteInterests {
        RewriteInterests::ENTITY_FIELDS | RewriteInterests::PACKET_MESSAGE
    }

    fn rewrite_packet_message(
        &mut self,
        ctx: &Context,
        _tick: u32,
        msg_type: i32,
        payload: &[u8],
    ) -> Result<MessageRewrite, ParserError> {
        if msg_type == EBaseGameEvents::GeSource1LegacyGameEventList as i32 {
            if let Ok(list) = CSvcMsgGameEventList::decode(payload) {
                self.death = death_keys(&list); 
            }
        } else if msg_type == EBaseGameEvents::GeSource1LegacyGameEvent as i32 && self.wants_killfeed() {
            if let Some(bytes) = self.killfeed_event(ctx, payload) {
                return Ok(MessageRewrite::Replace(bytes));
            }
        }
        Ok(MessageRewrite::Keep)
    }

    fn should_rewrite_entity(&mut self, _ctx: &Context, _e: EntityEvents, entity: &Entity) -> bool {
        let name = entity.class().name();
        name == "CCSPlayerPawn"
            || (self.wants_weapons() && is_weapon_class(name) && entity.get_property("m_OriginalOwnerXuidLow").is_ok())
    }

    fn should_track_entity(&mut self, _ctx: &Context, _e: EntityEvents, entity: &Entity) -> bool {
        let name = entity.class().name();
        name == "CCSPlayerPawn"
            || name == "CCSPlayerController"
            || (self.wants_weapons() && is_weapon_class(name) && entity.get_property("m_OriginalOwnerXuidLow").is_ok())
    }

    fn replace_entity_field(
        &mut self,
        ctx: &Context,
        _event: EntityEvents,
        entity: &Entity,
        field_name: &str,
        value: &FieldValue,
    ) -> Option<FieldValue> {
        // Waffen erst nach dem Dekodieren einmal vollständig abgleichen.
        // extra_entity_fields ersetzt auch schon vorhandene Felder.
        if entity.class().name() != "CCSPlayerPawn" || !pawn_field(field_name) {
            return None;
        }
        let fields = self.pawn_wanted(ctx, entity);
        let (_, wanted) = fields.into_iter().find(|(name, _)| name == field_name)?;
        (&wanted != value).then_some(wanted)
    }

    fn extra_entity_fields(&mut self, ctx: &Context, _event: EntityEvents, entity: &Entity) -> Vec<(String, FieldValue)> {
        if entity.class().name() != "CCSPlayerPawn" {
            let missing: Vec<(String, FieldValue)> = self
                .weapon_wanted(ctx, entity)
                .into_iter()
                .filter(|(name, value)| entity.get_property(name).ok() != Some(value))
                .collect();
            return missing;
        }
        let missing: Vec<(String, FieldValue)> = self
            .pawn_wanted(ctx, entity)
            .into_iter()
            .filter(|(name, value)| entity.get_property(name).ok() != Some(value))
            .collect();
        if !missing.is_empty() {
            if let Some(steamid) = pawn_steamid(ctx, entity) {
                *self.changed.entry(steamid).or_default() += 1;
            }
        }
        missing
    }
}

/// Modelle mit eingebauten Werten (für verwandte Modelle desselben Ordners).
const SEED_MODELS: [&str; 5] = [
    "agents/models/tm_phoenix/tm_phoenix.vmdl",
    "agents/models/ctm_sas/ctm_sas.vmdl",
    "agents/models/tm_professional/tm_professional_varf.vmdl",
    "agents/models/ctm_fbi/ctm_fbi_variantb.vmdl",
    "agents/models/ctm_st6/ctm_st6_variantl.vmdl",
];

/// Eingebaute Werte aus echten Demos (Modell-ID -> Aussehen).
fn seed_looks() -> Looks {
    let mut looks = Looks::new();
    let mut add = |path: &str, kind: &str, bodygroups: Vec<i32>, mesh: u64| {
        looks
            .entry(format!("{:016x}", resource_id(path)))
            .or_default()
            .insert(kind.into(), Look { bodygroups, mesh });
    };
    add("agents/models/tm_phoenix/tm_phoenix.vmdl", "plain", vec![0], 1);
    add("agents/models/ctm_sas/ctm_sas.vmdl", "plain", vec![0, 0], 5);
    add("agents/models/tm_professional/tm_professional_varf.vmdl", "gloves", vec![1], 2);
    add("agents/models/ctm_fbi/ctm_fbi_variantb.vmdl", "gloves", vec![0, 1], 9);
    // SEAL/ST6: Handschuh-Bodygroup vorn (aus einer im Spiel erzeugten Demo).
    add("agents/models/ctm_st6/ctm_st6_variantl.vmdl", "plain", vec![0, 0], 17);
    add("agents/models/ctm_st6/ctm_st6_variantl.vmdl", "gloves", vec![1, 0], 18);
    add("agents/models/tm_professional/tm_professional_varf5.vmdl", "plain", vec![0], 1);
    add("agents/models/tm_professional/tm_professional_varf5.vmdl", "gloves", vec![1], 2);
    looks
}

fn merge_looks(into: &mut Looks, from: Looks) {
    for (model, kinds) in from {
        into.entry(model).or_default().extend(kinds);
    }
}

fn read_cache(path: &str) -> Looks {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str::<Looks>(&text).ok())
        .unwrap_or_default()
}

fn chicken_of(scale: f32, breed: Option<&str>, coat: Option<u32>) -> Result<Chicken> {
    if !(0.25..=4.0).contains(&scale) {
        bail!("ungültige Huhn-Größe");
    }
    let breed = breed.unwrap_or("catalana");
    let Some(&(_, model, max)) = CHICKEN_BREEDS.iter().find(|(name, _, _)| *name == breed) else {
        bail!("unbekannte Huhn-Rasse");
    };
    let coat = coat.unwrap_or(0);
    if coat > max {
        bail!("ungültige Huhn-Farbe");
    }
    Ok(Chicken { scale, model: resource_id(model), material: coat_token(coat) })
}

fn rewrite(request_path: &str) -> Result<()> {
    let text = std::fs::read_to_string(request_path).context("Auftrag nicht lesbar")?;
    let request: Request = serde_json::from_str(&text).context("Auftrag ungültig")?;
    if request.players.is_empty() || request.players.len() > MAX_PLAYERS {
        bail!("ungültige Spielerzahl");
    }
    let mut models: HashMap<String, HashMap<u64, u64>> = HashMap::new();
    let mut chickens: HashMap<String, Chicken> = HashMap::new();
    let mut gloves: BTreeSet<String> = BTreeSet::new();
    let mut stickers: HashMap<String, BTreeSet<u64>> = HashMap::new();
    let mut skin_plan: HashMap<String, skins::PlayerSkins> = HashMap::new();
    let mut glove_players: BTreeSet<String> = BTreeSet::new();
    if request.known_models.len() > 512 {
        bail!("zu viele Modelle");
    }
    let mut paths: HashMap<u64, String> = HashMap::new();
    for path in request.known_models.iter().chain(SEED_MODELS.iter().map(|p| p.to_string()).collect::<Vec<_>>().iter()) {
        let path = valid_model(path)?;
        paths.insert(resource_id(&path), path);
    }
    for player in &request.players {
        if player.clear_stickers.len() > 64 || player.clear_stickers.iter().any(|d| *d == 0 || *d > 65535) {
            bail!("ungültige Waffenliste");
        }
        if !player.clear_stickers.is_empty() {
            stickers.insert(player.steamid.clone(), player.clear_stickers.iter().map(|d| *d as u64).collect());
        }
        if player.force_gloves {
            gloves.insert(player.steamid.clone());
        }
        if let Some(scale) = player.chicken {
            chickens.insert(player.steamid.clone(), chicken_of(scale, player.chicken_breed.as_deref(), player.chicken_coat)?);
        }
        if player.steamid.len() != 17 || !player.steamid.bytes().all(|b| b.is_ascii_digit()) {
            bail!("ungültige SteamID");
        }
        if !player.skins.is_empty() {
            let plan = skins::player_skins(&player.steamid, &player.skins)?;
            // Neue Handschuhe: Bodygroups passend zum Agenten einstellen (je Seite).
            if plan.glove.iter().any(Option::is_some) {
                glove_players.insert(player.steamid.clone());
            }
            skin_plan.insert(player.steamid.clone(), plan);
        }
        // Nur Spieler mit Agenten- oder Handschuh-Wunsch bekommen ein neues Aussehen.
        if player.t.is_none() && player.ct.is_none() && !player.force_gloves && !glove_players.contains(&player.steamid) {
            continue;
        }
        let entry = models.entry(player.steamid.clone()).or_default();
        for (team, path) in [(2u64, &player.t), (3, &player.ct)] {
            if let Some(path) = path {
                let path = valid_model(path)?;
                let id = resource_id(&path);
                entry.insert(team, id);
                paths.insert(id, path);
            }
        }
    }
    if request.input == request.output {
        bail!("Ein- und Ausgabe müssen verschieden sein");
    }

    if request.scenes.len() > 1024 || request.scenes.iter().any(|scene| scene.start >= scene.end || !skin_plan.contains_key(&scene.steamid)) {
        bail!("ungültige Skin-Szene");
    }
    let mut recorded = HashMap::new();
    let mut knife_fallbacks = BTreeSet::new();
    let mut looks = seed_looks();
    if let Some(cache) = &request.looks_cache {
        merge_looks(&mut looks, read_cache(cache));
    }
    let scoped = !request.scenes.is_empty();
    if request.learn.is_some() || scoped {
        let original = request.learn.as_ref().unwrap_or(&request.input);
        let learned = learn_items(original, &request.scenes, &skin_plan)?;
        recorded = learned.items;
        if scoped {
            for (owner, player) in &mut skin_plan {
                for (side, choice) in player.knife.iter_mut().enumerate() {
                    let Some(wish) = *choice else { continue };
                    let mut relevant = recorded.values().filter(|item| item.steamid == *owner
                        && item.team == 2 + side as u64 && skins::is_knife(item.def));
                    let Some(first) = relevant.next() else {
                        *choice = None;
                        continue;
                    };
                    if first.def == wish.def as u64 && relevant.all(|i| i.def == first.def) {
                        continue; // Reine Lackierung, kein Modellwechsel.
                    }
                    *choice = skins::compatible_knife(owner, wish, &learned.knives);
                    if *choice != Some(wish) {
                        knife_fallbacks.insert([wish.def, choice.map_or(0, |p| p.def), wish.paint, choice.map_or(0, |p| p.paint)]);
                    }
                }
            }
        }
        if let Some(cache) = &request.looks_cache {
            let mut stored = read_cache(cache);
            merge_looks(&mut stored, learned.looks.clone());
            let _ = std::fs::write(cache, serde_json::to_string(&stored)?);
        }
        merge_looks(&mut looks, learned.looks);
    }

    let input = BufReader::new(File::open(&request.input).context("Demo nicht lesbar")?);
    let output = BufWriter::new(File::create(&request.output).context("Ausgabe nicht schreibbar")?);
    let mut writer = DemoWriter::from_reader(input, output).map_err(|e| anyhow!("{e}"))?;
    let swap = writer.register_rewriter::<AgentSwap>();
    {
        let mut swap = swap.borrow_mut();
        swap.recorded = recorded;
        swap.scoped = scoped;
        swap.models = models;
        swap.chickens = chickens;
        swap.gloves = gloves;
        swap.stickers = stickers;
        swap.skins = skin_plan;
        swap.looks = looks;
        swap.paths = paths;
    }
    writer.run().map_err(|e| anyhow!("{e}"))?;
    drop(writer);
    let swap = swap.borrow();
    println!(
        "{}",
        serde_json::json!({
            "ok": true,
            "changed": swap.changed,
            "guessed": swap.guessed,
            "stickers": swap.sticker_weapons.len(),
            "killfeed": swap.killfeed,
            "skins": swap.swapped,
            "knifeFallbacks": knife_fallbacks,
        })
    );
    Ok(())
}

// ---------------------------------------------------------------- Lernen

/// Aussehen eines Spielermodells: Bodygroups und Mesh-Maske, wie CS2 sie
/// selbst gesetzt hat.
#[derive(Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, serde::Serialize, Deserialize)]
pub struct Look {
    pub bodygroups: Vec<i32>,
    pub mesh: u64,
}

/// Modell-ID (hex) -> "gloves" | "plain" -> Aussehen
pub type Looks = BTreeMap<String, BTreeMap<String, Look>>;

fn current_look(entity: &Entity) -> Option<(u64, bool, Look)> {
    let model = prop(entity, MODEL_FIELD).filter(|m| *m != 0)?;
    let count = prop(entity, BODYGROUP_LEN).unwrap_or(0).min(16) as usize;
    let mut bodygroups = Vec::with_capacity(count);
    for slot in 0..count {
        bodygroups.push(prop(entity, &format!("{BODYGROUP_PREFIX}{slot:04}")).unwrap_or(0) as i32);
    }
    let mesh = prop(entity, MESH_FIELD).unwrap_or(0);
    let gloves = prop(entity, GLOVES_FIELD).unwrap_or(0) != 0;
    Some((model, gloves, Look { bodygroups, mesh }))
}

#[derive(Default)]
struct Learned {
    looks: Looks,
    items: HashMap<u32, RecordedItem>,
    knives: BTreeSet<u32>,
}

#[derive(Default)]
struct Learner {
    scenes: Vec<Scene>,
    plan: HashMap<String, skins::PlayerSkins>,
    knives: Option<BTreeSet<u32>>,
    recorded: HashMap<u32, RecordedItem>,
    seen: HashMap<(u64, bool), HashMap<Look, usize>>,
}

impl Observer for Learner {
    fn interests(&self) -> Interests {
        Interests::ENTITY_STATE | Interests::ENTITY_EVENTS | Interests::TICK_END | Interests::STRING_TABLE_STATE
    }

    fn on_tick_end(&mut self, ctx: &Context) -> ObserverResult {
        let tick = ctx.tick();
        if !self.scenes.iter().any(|s| s.start <= tick && tick < s.end) {
            return Ok(());
        }
        for pawn in ctx.entities().iter().filter(|e| e.class().name() == "CCSPlayerPawn") {
            let Some(handle) = prop(pawn, "m_pWeaponServices.m_hActiveWeapon") else { continue };
            if self.recorded.contains_key(&(handle as u32)) { continue }
            let Some(steamid) = pawn_steamid(ctx, pawn) else { continue };
            if !self.scenes.iter().any(|s| s.steamid == steamid && s.start <= tick && tick < s.end) { continue }
            let Ok(item) = ctx.entities().get_by_handle(handle as usize) else { continue };
            let Some(def) = prop(item, "m_AttributeManager.m_Item.m_iItemDefinitionIndex") else { continue };
            let team = prop(pawn, "m_iTeamNum").unwrap_or(0);
            let Some(plan) = self.plan.get(&steamid) else { continue };
            if skins::is_knife(def) {
                if !matches!(team, 2 | 3) || plan.knife[(team - 2) as usize].is_none() {
                    continue;
                }
                self.knives.get_or_insert_with(|| skins::registered_knives(ctx));
            } else if !plan.weapons.contains_key(&def) {
                continue;
            }
            // Beim späteren Aufheben nicht mitten in der Animation umschalten.
            // Bei mehreren Trägern zählt die erste aufgenommene Verwendung.
            self.recorded.insert(item.handle(), RecordedItem { steamid, def, team });
        }
        Ok(())
    }

    fn on_entity(&mut self, _ctx: &Context, event: EntityEvents, entity: &Entity) -> ObserverResult {
        if event == EntityEvents::Deleted || entity.class().name() != "CCSPlayerPawn" {
            return Ok(());
        }
        let team = prop(entity, "m_iTeamNum").unwrap_or(0);
        if team != 2 && team != 3 {
            return Ok(());
        }
        if let Some((model, gloves, look)) = current_look(entity) {
            *self.seen.entry((model, gloves)).or_default().entry(look).or_default() += 1;
        }
        Ok(())
    }
}

/// Zur Prüfung: Aussehen je Spieler nach jedem Entity-Ereignis.
#[derive(Default)]
struct PlayerLooks {
    seen: BTreeMap<String, BTreeMap<String, usize>>,
}

impl Observer for PlayerLooks {
    fn interests(&self) -> Interests {
        Interests::ENTITY_STATE | Interests::ENTITY_EVENTS
    }

    fn on_entity(&mut self, ctx: &Context, event: EntityEvents, entity: &Entity) -> ObserverResult {
        if event == EntityEvents::Deleted || entity.class().name() != "CCSPlayerPawn" {
            return Ok(());
        }
        let team = prop(entity, "m_iTeamNum").unwrap_or(0);
        if let (Some(steamid), Some((model, gloves, look))) = (pawn_steamid(ctx, entity), current_look(entity)) {
            let key = format!("team={team} model={model:016x} gloves={gloves} bg={:?} mesh={}", look.bodygroups, look.mesh);
            *self.seen.entry(steamid).or_default().entry(key).or_default() += 1;
        }
        Ok(())
    }
}

/// Prüfhilfe: Waffen mit Stickern je Besitzer (Item-Definition -> Sticker-IDs).
#[derive(Default)]
struct StickerScan {
    seen: BTreeMap<String, BTreeMap<u64, BTreeSet<u32>>>,
}

impl Observer for StickerScan {
    fn interests(&self) -> Interests {
        Interests::ENTITY_STATE | Interests::ENTITY_EVENTS
    }

    fn on_entity(&mut self, _ctx: &Context, event: EntityEvents, entity: &Entity) -> ObserverResult {
        if event == EntityEvents::Deleted || !is_weapon_class(entity.class().name()) {
            return Ok(());
        }
        let (Some(owner), Some(definition)) =
            (weapon_owner(entity), prop(entity, "m_AttributeManager.m_Item.m_iItemDefinitionIndex"))
        else {
            return Ok(());
        };
        for slot in 0..ATTRIBUTE_SLOTS {
            let base = format!("{ATTRIBUTE_PREFIX}.{slot:04}");
            let Some(attribute) = prop(entity, &format!("{base}.m_iAttributeDefinitionIndex")) else {
                break;
            };
            if !STICKER_ID_ATTRIBUTES.contains(&attribute) {
                continue;
            }
            if let Ok(FieldValue::Float(raw)) = entity.get_property(&format!("{base}.m_iRawValue32")) {
                let id = raw.to_bits();
                if id != 0 {
                    self.seen.entry(owner.clone()).or_default().entry(definition).or_default().insert(id);
                }
            }
        }
        Ok(())
    }
}

/// Prüfhilfe: vollständige Attributlisten der Waffen mit Stickern, je Zeile eine Waffe.
#[derive(Default)]
struct AttributeScan {
    seen: BTreeSet<String>,
}

impl Observer for AttributeScan {
    fn interests(&self) -> Interests {
        Interests::ENTITY_STATE | Interests::ENTITY_EVENTS
    }

    fn on_entity(&mut self, _ctx: &Context, event: EntityEvents, entity: &Entity) -> ObserverResult {
        if event == EntityEvents::Deleted || !is_weapon_class(entity.class().name()) {
            return Ok(());
        }
        let count = prop(entity, ATTRIBUTE_PREFIX).unwrap_or(0).min(ATTRIBUTE_SLOTS as u64) as usize;
        let mut sticker = false;
        let mut line = format!(
            "{} def={} n={count}",
            weapon_owner(entity).unwrap_or_else(|| "?".into()),
            prop(entity, "m_AttributeManager.m_Item.m_iItemDefinitionIndex").unwrap_or(0)
        );
        for slot in 0..count {
            let base = format!("{ATTRIBUTE_PREFIX}.{slot:04}");
            let id = prop(entity, &format!("{base}.m_iAttributeDefinitionIndex")).unwrap_or(0);
            let Ok(FieldValue::Float(raw)) = entity.get_property(&format!("{base}.m_iRawValue32")) else { continue };
            // Sticker- und Schema-Nummern stehen als Ganzzahl in den Bits des Float-Felds.
            let bits = raw.to_bits();
            line.push_str(&if bits != 0 && bits < 1 << 20 { format!(" {id}=#{bits}") } else { format!(" {id}={raw}") });
            sticker |= STICKER_ID_ATTRIBUTES.contains(&id);
        }
        if sticker {
            self.seen.insert(line);
        }
        Ok(())
    }
}

fn attribute_scan(demo: &str) -> Result<()> {
    let input = BufReader::new(File::open(demo)?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    let scan = parser.register_observer::<AttributeScan>();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    for line in &scan.borrow().seen {
        println!("{line}");
    }
    Ok(())
}

/// Prüfhilfe: alle Felder der Waffen und Handschuhe eines Spielers (eindeutige Werte).
#[derive(Default)]
struct EconScan {
    steamid: String,
    seen: BTreeMap<String, BTreeMap<String, BTreeSet<String>>>,
}

impl Observer for EconScan {
    fn interests(&self) -> Interests {
        Interests::ENTITY_STATE | Interests::ENTITY_EVENTS
    }

    fn on_entity(&mut self, ctx: &Context, event: EntityEvents, entity: &Entity) -> ObserverResult {
        if event == EntityEvents::Deleted {
            return Ok(());
        }
        let name = entity.class().name();
        let key = if name == "CCSPlayerPawn" {
            if pawn_steamid(ctx, entity).as_deref() != Some(self.steamid.as_str()) {
                return Ok(());
            }
            "pawn".to_string()
        } else if name.contains("ViewModel") {
            format!("{name}")
        } else {
            if weapon_owner(entity).as_deref() != Some(self.steamid.as_str()) {
                return Ok(());
            }
            format!("{name} def={}", prop(entity, "m_AttributeManager.m_Item.m_iItemDefinitionIndex").unwrap_or(0))
        };
        let entry = self.seen.entry(key).or_default();
        for field in entity.fields() {
            let n = &field.name;
            let interesting = n.contains("Econ") || n.contains("Fallback") || n.contains("m_AttributeManager")
                || n.contains("m_hModel") || n.contains("ModelIndex") || n.contains("MeshGroupMask")
                || n.contains("Gloves") || n.contains("m_hWeapon") || n.contains("m_nSubclassID");
            if interesting {
                let values = entry.entry(n.clone()).or_default();
                if values.len() < 12 {
                    values.insert(format!("{:?}", field.value));
                }
            }
        }
        Ok(())
    }
}

fn econ_scan(demo: &str, steamid: &str) -> Result<()> {
    let input = BufReader::new(File::open(demo)?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    let scan = parser.register_observer::<EconScan>();
    scan.borrow_mut().steamid = steamid.to_string();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    for (key, fields) in &scan.borrow().seen {
        println!("{key}");
        for (field, values) in fields {
            println!("  {field} = {values:?}");
        }
    }
    Ok(())
}

/// Zur Prüfung: Spielereignisse mit Waffenangaben (Killfeed), eine Zeile je Ereignis.
#[derive(Default)]
struct EventScan;

impl Observer for EventScan {
    fn interests(&self) -> Interests {
        Interests::BASE_GAME_EVENT
    }

    fn on_game_event(&mut self, _ctx: &Context, ge: &GameEvent) -> ObserverResult {
        if ge.iter().any(|(k, _)| k.starts_with("weapon")) {
            let keys: Vec<String> = ge.iter().map(|(k, v)| format!("{k}={v:?}")).collect();
            println!("{} {}", ge.name(), keys.join(" "));
        }
        Ok(())
    }
}

fn event_scan(demo: &str) -> Result<()> {
    let input = BufReader::new(File::open(demo)?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    parser.register_observer::<EventScan>();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    Ok(())
}

fn sticker_scan(demo: &str) -> Result<()> {
    let input = BufReader::new(File::open(demo)?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    let scan = parser.register_observer::<StickerScan>();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    println!("{}", serde_json::to_string(&scan.borrow().seen)?);
    Ok(())
}

fn player_looks(demo: &str) -> Result<()> {
    let input = BufReader::new(File::open(demo)?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    let looks = parser.register_observer::<PlayerLooks>();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    for (steamid, keys) in &looks.borrow().seen {
        println!("{steamid}");
        for (key, n) in keys {
            println!("  {key}  x{n}");
        }
    }
    Ok(())
}

/// Zur Prüfung: Prüfsumme aller Entity-Felder je Ereignis, ohne
/// Modell-/Bodygroup-Felder der Pawns.
#[derive(Default)]
struct Fingerprint {
    events: Vec<u64>,
    detail: Vec<Vec<String>>,
}

impl Observer for Fingerprint {
    fn interests(&self) -> Interests {
        Interests::ENTITY_STATE | Interests::ENTITY_EVENTS
    }

    fn on_entity(&mut self, ctx: &Context, event: EntityEvents, entity: &Entity) -> ObserverResult {
        use std::hash::{Hash, Hasher};
        let mut hasher = std::collections::hash_map::DefaultHasher::new();
        (ctx.tick(), entity.index(), entity.class().name(), event as u8).hash(&mut hasher);
        let keep = self.detail.len() < 2000;
        let mut lines = Vec::new();
        if keep {
            lines.push(format!("tick {} #{} {} {:?}", ctx.tick(), entity.index(), entity.class().name(), event));
        }
        if event != EntityEvents::Deleted {
            for field in entity.fields() {
                if field.name.contains("m_modelState.m_") || field.name == SCALE_FIELD || field.name == MATERIAL_FIELD {
                    continue;
                }
                if is_sticker_value(entity, &field.name) || skins::is_skin_field(&field.name) {
                    continue;
                }
                let value = format!("{:?}", field.value);
                field.name.hash(&mut hasher);
                value.hash(&mut hasher);
                if keep {
                    lines.push(format!("{} = {value}", field.name));
                }
            }
        }
        if keep {
            self.detail.push(lines);
        }
        self.events.push(hasher.finish());
        Ok(())
    }
}

fn fingerprint(demo: &str) -> Result<(Vec<u64>, Vec<Vec<String>>)> {
    let input = BufReader::new(File::open(demo)?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    let print = parser.register_observer::<Fingerprint>();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    let events = std::mem::take(&mut print.borrow_mut().events);
    let detail = std::mem::take(&mut print.borrow_mut().detail);
    Ok((events, detail))
}

fn compare(a: &str, b: &str) -> Result<()> {
    let ((left, left_detail), (right, right_detail)) = (fingerprint(a)?, fingerprint(b)?);
    let first = left.iter().zip(&right).position(|(x, y)| x != y);
    println!(
        "Ereignisse: {} / {}, erste Abweichung: {:?}",
        left.len(),
        right.len(),
        first
    );
    if let Some(i) = first {
        if let (Some(l), Some(r)) = (left_detail.get(i), right_detail.get(i)) {
            println!("{}", l[0]);
            for line in l.iter().filter(|line| !r.contains(line)) {
                println!("  - {line}");
            }
            for line in r.iter().filter(|line| !l.contains(line)) {
                println!("  + {line}");
            }
        }
    }
    if first.is_some() || left.len() != right.len() {
        bail!("Demos weichen außerhalb der Modellfelder ab");
    }
    Ok(())
}

/// Liest aus einer unveränderten Demo, wie CS2 jedes Modell mit und ohne
/// Handschuhe darstellt (häufigster Stand).
fn learn(demo: &str) -> Result<Looks> {
    Ok(learn_items(demo, &[], &HashMap::new())?.looks)
}

fn learn_items(demo: &str, scenes: &[Scene], plan: &HashMap<String, skins::PlayerSkins>) -> Result<Learned> {
    let input = BufReader::new(File::open(demo).context("Demo nicht lesbar")?);
    let mut parser = Parser::from_reader(input).map_err(|e| anyhow!("{e}"))?;
    let learner = parser.register_observer::<Learner>();
    learner.borrow_mut().scenes = scenes.to_vec();
    learner.borrow_mut().plan = plan.clone();
    parser.run_to_end().map_err(|e| anyhow!("{e}"))?;
    let mut looks = Looks::new();
    let mut learner = learner.borrow_mut();
    for ((model, gloves), counts) in learner.seen.iter() {
        if let Some((look, _)) = counts.iter().max_by_key(|(look, n)| (**n, (*look).clone())) {
            looks
                .entry(format!("{model:016x}"))
                .or_default()
                .insert(if *gloves { "gloves" } else { "plain" }.into(), look.clone());
        }
    }
    Ok(Learned { looks, items: std::mem::take(&mut learner.recorded), knives: learner.knives.take().unwrap_or_default() })
}

// ---------------------------------------------------------------- Prüfen

/// Schreibt zur Fehlersuche auf, welche Modell-, Bodygroup- und
/// Handschuhwerte die Pawns tragen und welche Felder beim Erzeugen im
/// Paket stehen. Ändert nichts.
#[derive(Default)]
struct Probe {
    created_fields: BTreeMap<String, usize>,
    created: usize,
    created_with_model: usize,
    looks: BTreeMap<String, BTreeSet<String>>,
}

impl DemoRewriter for Probe {
    fn interests(&self) -> RewriteInterests {
        RewriteInterests::ENTITY_FIELDS
    }

    fn should_rewrite_entity(&mut self, ctx: &Context, event: EntityEvents, entity: &Entity) -> bool {
        if entity.class().name() != "CCSPlayerPawn" {
            return false;
        }
        if event == EntityEvents::Created {
            self.created += 1;
        }
        let steamid = pawn_steamid(ctx, entity).unwrap_or_else(|| "?".into());
        let mut look = format!(
            "team={} model={:016x} gloves={}",
            prop(entity, "m_iTeamNum").unwrap_or(0),
            prop(entity, MODEL_FIELD).unwrap_or(0),
            prop(entity, "m_EconGloves.m_iItemDefinitionIndex").unwrap_or(0),
        );
        for slot in 0..4 {
            if let Some(v) = prop(entity, &format!("{BODYGROUP_PREFIX}{slot:04}")) {
                look.push_str(&format!(" bg{slot}={}", v as i64));
            }
        }
        self.looks.entry(steamid).or_default().insert(look);
        true
    }

    fn should_track_entity(&mut self, _ctx: &Context, _e: EntityEvents, entity: &Entity) -> bool {
        let name = entity.class().name();
        name == "CCSPlayerPawn" || name == "CCSPlayerController"
    }

    fn replace_entity_field(
        &mut self,
        _ctx: &Context,
        event: EntityEvents,
        _entity: &Entity,
        field_name: &str,
        _value: &FieldValue,
    ) -> Option<FieldValue> {
        if event == EntityEvents::Created
            && (field_name.contains("m_modelState") || field_name.starts_with("m_EconGloves.m_iItemDef"))
        {
            *self.created_fields.entry(format!("{field_name} ({})", _value.type_name())).or_default() += 1;
            if field_name == MODEL_FIELD {
                self.created_with_model += 1;
            }
        }
        None
    }
}

fn inspect(demo: &str, scratch: &str) -> Result<()> {
    let input = BufReader::new(File::open(demo)?);
    let output = BufWriter::new(File::create(scratch)?);
    let mut writer = DemoWriter::from_reader(input, output).map_err(|e| anyhow!("{e}"))?;
    let probe = writer.register_rewriter::<Probe>();
    writer.run().map_err(|e| anyhow!("{e}"))?;
    let _ = std::fs::remove_file(scratch);
    let probe = probe.borrow();
    println!("Pawns erzeugt: {}, davon mit m_hModel im Paket: {}", probe.created, probe.created_with_model);
    for (name, count) in &probe.created_fields {
        println!("  beim Erzeugen: {name} x{count}");
    }
    for (steamid, looks) in &probe.looks {
        println!("{steamid}");
        for look in looks {
            println!("  {look}");
        }
    }
    Ok(())
}

/// Stack für die eigentliche Arbeit. Windows gibt dem Hauptthread nur 1 MB; das
/// Entpacken großer Demos (viele Entitäten, tiefe Feldpfade) braucht mehr.
const WORK_STACK: usize = 256 * 1024 * 1024;

fn main() -> Result<()> {
    std::thread::Builder::new()
        .name("tecmon-rewriter".into())
        .stack_size(WORK_STACK)
        .spawn(run)
        .context("Arbeits-Thread nicht startbar")?
        .join()
        .map_err(|_| anyhow!("Rewriter abgestürzt"))?
}

fn run() -> Result<()> {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("inspect") if args.len() == 4 => inspect(&args[2], &args[3]),
        Some("rewrite") if args.len() == 3 => rewrite(&args[2]),
        Some("looks") if args.len() == 3 => player_looks(&args[2]),
        Some("events") if args.len() == 3 => event_scan(&args[2]),
        Some("stickers") if args.len() == 3 => sticker_scan(&args[2]),
        Some("attributes") if args.len() == 3 => attribute_scan(&args[2]),
        Some("econ") if args.len() == 4 => econ_scan(&args[2], &args[3]),
        Some("compare") if args.len() == 4 => compare(&args[2], &args[3]),
        Some("learn") if args.len() == 3 => {
            println!("{}", serde_json::to_string_pretty(&learn(&args[2])?)?);
            Ok(())
        }
        Some("hash") if args.len() == 3 => {
            println!("{:016x}", resource_id(&args[2]));
            Ok(())
        }
        _ => bail!("Aufruf: inspect <demo> <tmp> | rewrite <auftrag.json> | hash <pfad>"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resource_ids_match_real_demo() {
        assert_eq!(resource_id("agents/models/ctm_sas/ctm_sas.vmdl"), 0xdfab7cb9fec05111);
        assert_eq!(resource_id("agents/models/tm_phoenix/tm_phoenix.vmdl"), 0xc78dd1a3fe45c901);
        assert_eq!(resource_id("agents/models/ctm_fbi/ctm_fbi_variantb.vmdl"), 0x820d2c0493aa15e9);
    }

    #[test]
    fn coat_tokens_match_real_demo() {
        // Materialgruppen der Hühner auf der Karte aus einer echten Demo.
        let seen = [1347516877u32, 3661698933, 3742522097, 628863847];
        for coat in 1..=4 {
            assert!(seen.contains(&coat_token(coat)), "Farbe {coat}");
        }
        assert_eq!(coat_token(0), 0);
        assert_eq!(resource_id("models/chicken/chicken.vmdl"), 8795782451463713622);
    }

    #[test]
    fn chicken_breeds_are_checked() {
        assert!(chicken_of(1.0, None, None).is_ok());
        assert!(chicken_of(1.0, Some("silkie"), Some(8)).is_ok());
        assert!(chicken_of(1.0, Some("silkie"), Some(9)).is_err());
        assert!(chicken_of(1.0, Some("models/x.vmdl"), None).is_err());
        assert!(chicken_of(9.0, None, None).is_err());
    }

    #[test]
    fn mesh_mask_follows_bodygroups() {
        assert_eq!(mesh_from(&[0], None), 1);
        assert_eq!(mesh_from(&[1], None), 2);
        assert_eq!(mesh_from(&[0, 0], None), 5);
        assert_eq!(mesh_from(&[0, 1], None), 9);
    }

    #[test]
    fn gloves_and_defuse_kit_are_independent_for_both_fbi_layouts() {
        let looks = seed_looks();
        let layout = |file: &str| agent_layout(&looks, resource_id(file), Some(&file.to_string())).unwrap();
        let operator = layout("agents/models/ctm_fbi/ctm_fbi_variantf.vmdl");
        let swat = layout("agents/models/ctm_fbi/ctm_fbi_variantb.vmdl");
        assert_eq!(equipped_look(operator, true, false), Look { bodygroups: vec![1, 0], mesh: 18 });
        assert_eq!(equipped_look(operator, true, true), Look { bodygroups: vec![1, 1], mesh: 34 });
        assert_eq!(equipped_look(operator, false, true).mesh, 33);
        assert_eq!(equipped_look(swat, true, false), Look { bodygroups: vec![0, 1], mesh: 9 });
        assert_eq!(equipped_look(swat, false, true), Look { bodygroups: vec![1, 0], mesh: 6 });
        let t = layout("agents/models/tm_professional/tm_professional_varf.vmdl");
        assert_eq!(equipped_look(t, true, true), Look { bodygroups: vec![1], mesh: 2 });
    }

    #[test]
    fn looks_use_known_values_first() {
        let looks = seed_looks();
        let fbi = resource_id("agents/models/ctm_fbi/ctm_fbi_variantb.vmdl");
        assert_eq!(wanted_look(&looks, fbi, true, 2, None), (Look { bodygroups: vec![0, 1], mesh: 9 }, true));
        assert_eq!(wanted_look(&looks, fbi, false, 2, None), (Look { bodygroups: vec![0, 0], mesh: 5 }, false));
        let sas = resource_id("agents/models/ctm_sas/ctm_sas.vmdl");
        assert_eq!(wanted_look(&looks, sas, true, 2, None), (Look { bodygroups: vec![0, 1], mesh: 9 }, false));
        assert_eq!(wanted_look(&looks, sas, true, 2, Some(0)), (Look { bodygroups: vec![1, 0], mesh: 6 }, false));
    }

    #[test]
    fn related_models_share_the_glove_slot() {
        let looks = seed_looks();
        let mut paths = HashMap::new();
        for p in SEED_MODELS.iter().chain(["agents/models/ctm_st6/ctm_st6_variantj.vmdl", "agents/models/ctm_fbi/ctm_fbi_variantf.vmdl"].iter()) {
            paths.insert(resource_id(p), p.to_string());
        }
        let st6 = resource_id("agents/models/ctm_st6/ctm_st6_variantj.vmdl");
        assert_eq!(family_glove_slot(&looks, &paths, st6, 2), Some(0));
        assert_eq!(wanted_look(&looks, st6, true, 2, Some(0)).0, Look { bodygroups: vec![1, 0], mesh: 6 });
        let fbi = resource_id("agents/models/ctm_fbi/ctm_fbi_variantf.vmdl");
        assert_eq!(family_glove_slot(&looks, &paths, fbi, 2), Some(1));
        // Andere Zahl an Bodygroups: kein Hinweis.
        assert_eq!(family_glove_slot(&looks, &paths, st6, 3), None);
    }

    #[test]
    fn model_paths_are_checked() {
        assert!(valid_model("characters/models/ctm_sas/ctm_sas.vmdl").is_ok());
        assert!(valid_model("agents/models/ctm_sas/ctm_sas.vmdl").is_ok());
        assert!(valid_model("characters/models/../x.vmdl").is_err());
        assert!(valid_model("weapons/models/knife.vmdl").is_err());
        assert!(valid_model("characters/models/a b.vmdl").is_err());
    }

    #[test]
    fn resource_id_ignores_case() {
        assert_eq!(
            resource_id("characters/models/ctm_sas/ctm_sas.vmdl"),
            resource_id("Characters\\Models\\CTM_SAS\\ctm_sas.vmdl")
        );
    }
}
