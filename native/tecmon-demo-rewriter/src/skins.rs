//! Skin-Tausch: Waffen-Skins, Messer und Handschuhe in einer Kopie der Demo.
//!
//! Eigener Code des TecMon Companion (MIT). Gesetzt werden nur die Felder, die
//! CS2 selbst für Skins ins Netz schickt: Item-Definition, Qualität, Item-ID,
//! Namensschild, die Attribute „Paintkit“ (6), „Muster“ (7) und „Abnutzung“ (8)
//! sowie die Fallback-Werte. Bei Messern bestimmt die Unterklasse das Modell.

use crate::sticker_spots::{Spot, FIFTH_SPOTS};
use crate::{prop, string_token, ATTRIBUTE_PREFIX, STICKER_ID_ATTRIBUTES};
use crate::{resource_id, MODEL_FIELD};
use anyhow::{bail, Result};
use source2_demo::prelude::*;
use std::collections::{BTreeSet, HashMap};

/// Namensschild auf getauschten Teilen mit der TecMon-Webadresse.
pub const SKIN_TAG: &str = "www.TecMon.Online";
const GLOVE_PREFIX: &str = "m_EconGloves.m_NetworkedDynamicAttributes.m_Attributes";
const ATTR_PAINT: u64 = 6;
const ATTR_SEED: u64 = 7;
const ATTR_WEAR: u64 = 8;
/// Je Stickerplatz: ID (113 + 4n), Kratzer, Größe, Drehung, dazu Versatz x/y (278 + 2n) und die
/// Stelle auf der Waffe (290 + n). Nummern aus items_game.txt von CS2, an echten Demos geprüft.
const STICKER_OFFSET: u64 = 278;
const STICKER_SPOT: u64 = 290;
/// CS2 zeigt höchstens fünf Sticker je Waffe (`max_num_stickers` in items_game.txt).
pub const STICKER_SLOTS: usize = 5;
const MAX_STICKER_ID: u32 = 100_000;
const MAX_ATTRIBUTES: usize = 64;
pub const MAX_SKINS: usize = 48;

/// Waffen, deren Skin sich tauschen lässt (Item-Definitionen aus CS2).
const WEAPONS: [u32; 35] = [
    1, 2, 3, 4, 7, 8, 9, 10, 11, 13, 14, 16, 17, 19, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 38, 39, 40,
    60, 61, 63, 64,
];

/// Messer: Item-Definition -> Modell (aus items_game.txt von CS2).
const KNIVES: [(u32, &str); 22] = [
    (42, "weapons/models/knife/knife_default_ct/weapon_knife_default_ct.vmdl"),
    (59, "weapons/models/knife/knife_default_t/weapon_knife_default_t.vmdl"),
    (500, "weapons/models/knife/knife_bayonet/weapon_knife_bayonet.vmdl"),
    (503, "weapons/models/knife/knife_css/weapon_knife_css.vmdl"),
    (505, "weapons/models/knife/knife_flip/weapon_knife_flip.vmdl"),
    (506, "weapons/models/knife/knife_gut/weapon_knife_gut.vmdl"),
    (507, "weapons/models/knife/knife_karambit/weapon_knife_karambit.vmdl"),
    (508, "weapons/models/knife/knife_m9/weapon_knife_m9.vmdl"),
    (509, "weapons/models/knife/knife_tactical/weapon_knife_tactical.vmdl"),
    (512, "weapons/models/knife/knife_falchion/weapon_knife_falchion.vmdl"),
    (514, "weapons/models/knife/knife_bowie/weapon_knife_bowie.vmdl"),
    (515, "weapons/models/knife/knife_butterfly/weapon_knife_butterfly.vmdl"),
    (516, "weapons/models/knife/knife_push/weapon_knife_push.vmdl"),
    (517, "weapons/models/knife/knife_cord/weapon_knife_cord.vmdl"),
    (518, "weapons/models/knife/knife_canis/weapon_knife_canis.vmdl"),
    (519, "weapons/models/knife/knife_ursus/weapon_knife_ursus.vmdl"),
    (520, "weapons/models/knife/knife_navaja/weapon_knife_navaja.vmdl"),
    (521, "weapons/models/knife/knife_outdoor/weapon_knife_outdoor.vmdl"),
    (522, "weapons/models/knife/knife_stiletto/weapon_knife_stiletto.vmdl"),
    (523, "weapons/models/knife/knife_talon/weapon_knife_talon.vmdl"),
    (525, "weapons/models/knife/knife_skeleton/weapon_knife_skeleton.vmdl"),
    (526, "weapons/models/knife/knife_kukri/weapon_knife_kukri.vmdl"),
];

/// Messer: Item-Definition -> Waffenname im Ereignis `player_death` (Killfeed-Symbol).
const KILLFEED: [(u32, &str); 22] = [
    (42, "knife"),
    (59, "knife_t"),
    (500, "bayonet"),
    (503, "knife_css"),
    (505, "knife_flip"),
    (506, "knife_gut"),
    (507, "knife_karambit"),
    (508, "knife_m9_bayonet"),
    (509, "knife_tactical"),
    (512, "knife_falchion"),
    (514, "knife_survival_bowie"),
    (515, "knife_butterfly"),
    (516, "knife_push"),
    (517, "knife_cord"),
    (518, "knife_canis"),
    (519, "knife_ursus"),
    (520, "knife_gypsy_jackknife"),
    (521, "knife_outdoor"),
    (522, "knife_stiletto"),
    (523, "knife_widowmaker"),
    (525, "knife_skeleton"),
    (526, "knife_kukri"),
];

const GLOVES: [u32; 8] = [4725, 5027, 5030, 5031, 5032, 5033, 5034, 5035];

/// Messer mit Standard-Seite (59 = T, 42 = CT).
fn default_side(def: u64) -> Option<usize> {
    match def {
        59 => Some(0),
        42 => Some(1),
        _ => None,
    }
}

pub fn knife_model(def: u32) -> Option<&'static str> {
    KNIVES.iter().find(|(d, _)| *d == def).map(|(_, m)| *m)
}

pub fn is_knife(def: u64) -> bool {
    KNIVES.iter().any(|(d, _)| *d as u64 == def)
}

/// Waffenname eines Messers im Killfeed.
pub fn killfeed_name(def: u32) -> Option<&'static str> {
    KILLFEED.iter().find(|(d, _)| *d == def).map(|(_, n)| *n)
}

/// Ist der Waffenname im Ereignis ein Messer (Standard oder Econ)?
pub fn is_knife_kill(weapon: &str) -> bool {
    KILLFEED.iter().any(|(_, n)| *n == weapon)
}

/// „Faux“-Item-ID wie CS2 sie in `player_death` schickt: Markierung, Paintkit, Definition.
pub fn faux_item_id(p: &Paint) -> u64 {
    0xF000_0000_0000_0000 | ((p.paint as u64 & 0xFFFF) << 16) | (p.def as u64 & 0xFFFF)
}

/// Ein Skin-Wunsch, fertig geprüft.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Paint {
    pub def: u32,
    pub paint: u32,
    pub seed: u32,
    pub wear: f32,
    pub legacy: Option<u8>,
    /// Gewählte Sticker auf den Plätzen 1 bis 5 (0 = leer); None = Sticker nicht gewählt.
    pub stickers: Option<[u32; STICKER_SLOTS]>,
    pub item_id: u64,
}

/// Skins eines Spielers. Seiten-Index 0 = T, 1 = CT.
#[derive(Default, Clone)]
pub struct PlayerSkins {
    pub weapons: HashMap<u64, Paint>,
    pub knife: [Option<Paint>; 2],
    pub glove: [Option<Paint>; 2],
}

/// FNV-1a: feste, nachvollziehbare Item-ID je Spieler und Skin.
fn item_id(steamid: &str, kind: &str, p: &Paint) -> u64 {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    let mut text = format!("{steamid}|{kind}|{}|{}|{}|{}", p.def, p.paint, p.seed, p.wear.to_bits());
    // Andere Sticker = anderer Gegenstand, sonst könnte CS2 eine zwischengespeicherte Textur zeigen.
    if let Some(stickers) = p.stickers {
        text.push_str(&format!("|{stickers:?}"));
    }
    for b in text.bytes() {
        h ^= b as u64;
        h = h.wrapping_mul(0x0000_0100_0000_01b3);
    }
    // Oberstes Byte = TECMON_ID_MARK: kollidiert nicht mit echten Inventar-IDs (oberstes Byte 0).
    // Nie die Faux-Markierung 0xF…: CS2 liest daraus Definition und Paintkit (bits 0–31) und stürzt
    // bei Unsinn-Werten ab bzw. zeigt keine Handschuhe.
    (h & 0x00FF_FFFF_FFFF_FFFF) | ((TECMON_ID_MARK as u64) << 56)
}

/// Markierung im obersten Byte der Item-ID getauschter Gegenstände.
pub const TECMON_ID_MARK: u32 = 0x7E;

/// Trägt die obere Hälfte einer Item-ID die TecMon-Markierung?
pub fn is_tecmon_id_high(high: u64) -> bool {
    high >> 24 == TECMON_ID_MARK as u64
}

fn sides(side: &Option<String>) -> Result<Vec<usize>> {
    Ok(match side.as_deref() {
        None => vec![0, 1],
        Some("t") => vec![0],
        Some("ct") => vec![1],
        Some(_) => bail!("ungültige Seite"),
    })
}

/// Skin-Wünsche eines Spielers prüfen: nur bekannte Waffen, Messer und Handschuhe, Zahlen in Grenzen.
pub fn player_skins(steamid: &str, list: &[crate::SkinRequest]) -> Result<PlayerSkins> {
    if list.len() > MAX_SKINS {
        bail!("zu viele Skins");
    }
    let mut out = PlayerSkins::default();
    for s in list {
        if !s.wear.is_finite() || !(0.0..=1.0).contains(&s.wear) || s.seed > 1000 || s.paint_kit > 100_000 {
            bail!("ungültiger Skin");
        }
        let mut paint = Paint {
            def: s.def,
            paint: s.paint_kit,
            seed: s.seed,
            // CS2 zeigt Abnutzung 0 nicht sauber; kleinster Wert wie im Spiel.
            wear: s.wear.max(0.000_001),
            legacy: None,
            stickers: None,
            item_id: 0,
        };
        if let Some(stickers) = s.stickers {
            if s.kind != "weapon" || stickers.iter().any(|id| *id > MAX_STICKER_ID) || stickers.iter().all(|id| *id == 0) {
                bail!("ungültige Sticker");
            }
            paint.stickers = Some(stickers);
        }
        match s.kind.as_str() {
            "weapon" => {
                // Paintkit 0 = Waffe ohne Skin (skin-vanilla-v1), dann ohne altes/neues Skin-Modell.
                if !WEAPONS.contains(&s.def) || s.side.is_some() || (s.paint_kit == 0 && s.legacy.is_some()) {
                    bail!("ungültige Waffe");
                }
                if let Some(l) = s.legacy {
                    if l > 1 {
                        bail!("ungültiges Waffenmodell");
                    }
                    paint.legacy = Some(l);
                }
                paint.item_id = item_id(steamid, "weapon", &paint);
                out.weapons.insert(s.def as u64, paint);
            }
            "knife" => {
                if knife_model(s.def).is_none() || s.legacy.is_some() {
                    bail!("ungültiges Messer");
                }
                paint.item_id = item_id(steamid, "knife", &paint);
                for side in sides(&s.side)? {
                    out.knife[side] = Some(paint);
                }
            }
            "glove" => {
                if !GLOVES.contains(&s.def) || s.paint_kit == 0 || s.legacy.is_some() {
                    bail!("ungültige Handschuhe");
                }
                paint.item_id = item_id(steamid, "glove", &paint);
                for side in sides(&s.side)? {
                    out.glove[side] = Some(paint);
                }
            }
            _ => bail!("unbekannte Skin-Art"),
        }
    }
    Ok(out)
}

/// Ein Attribut-Wunsch: Nummer, Wert und ob er neu angehängt wird, wenn er fehlt.
type Wish = (u64, f32, bool);

/// Attribute 6, 7 und 8 (Paintkit, Muster, Abnutzung).
fn paint_wishes(paint: &Paint) -> Vec<Wish> {
    // Vanilla-Messer und Waffen ohne Skin (Paintkit 0) brauchen keine neuen Attribute.
    let add = paint.paint != 0;
    vec![(ATTR_PAINT, paint.paint as f32, add), (ATTR_SEED, paint.seed as f32, add), (ATTR_WEAR, paint.wear, add)]
}

/// Stelle und Versatz des fünften Stickers. Die meisten Waffen haben nur vier eigene Stellen, eine
/// fehlende zeichnet CS2 auf der ersten (Aufnahme vom 31.12.2026: Sticker 5 lag auf Sticker 1).
fn fifth_spot(def: u32, legacy: Option<u8>) -> Spot {
    let (_, new, old) = FIFTH_SPOTS.iter().find(|(d, ..)| *d == def).copied().unwrap_or_default();
    if legacy == Some(1) { old } else { new }
}

/// Gewählte Sticker: fünf feste Plätze ohne eigene Platzierung. Die echten Sticker verschwinden
/// ganz, auch ihre Kratzer, Drehung und Verschiebung. IDs und Stelle sind Ganzzahlen, CS2 legt
/// ihre Bits in dasselbe Feld wie Kommazahlen.
fn sticker_wishes(stickers: &[u32; STICKER_SLOTS], def: u32, legacy: Option<u8>) -> Vec<Wish> {
    let mut out = Vec::new();
    for (n, id) in stickers.iter().enumerate() {
        let (n, base) = (n as u64, STICKER_ID_ATTRIBUTES[n]);
        let used = *id != 0;
        let (spot, x, y) = if n == 4 && used { fifth_spot(def, legacy) } else { (n as u32, 0.0, 0.0) };
        out.push((base, f32::from_bits(*id), used));
        out.push((STICKER_SPOT + n, f32::from_bits(spot), used));
        out.push((base + 1, 0.0, false));
        out.push((base + 2, 1.0, false));
        out.push((base + 3, 0.0, false));
        out.push((STICKER_OFFSET + 2 * n, x, x != 0.0));
        out.push((STICKER_OFFSET + 2 * n + 1, y, y != 0.0));
    }
    // Ein sechster Platz steht noch in den Spieldaten, wird aber nicht vergeben.
    out.push((STICKER_ID_ATTRIBUTES[5], 0.0, false));
    out
}

/// Hat der Spieler für diese Waffe eigene Sticker gewählt?
pub fn picked_stickers(skins: &HashMap<String, PlayerSkins>, owner: &str, def: u64) -> bool {
    skins.get(owner).and_then(|p| p.weapons.get(&def)).is_some_and(|p| p.stickers.is_some())
}

/// Attribut-Wünsche auf die vorhandene Liste `known` (Nummer je Platz) verteilen; fehlende hinten anhängen.
fn attribute_fields(known: &[Option<u64>], prefix: &str, wishes: &[Wish], out: &mut Vec<(String, FieldValue)>) {
    let count = known.len();
    let mut next = count;
    for &(attribute, value, add) in wishes {
        let slot = match known.iter().position(|id| *id == Some(attribute)) {
            Some(slot) => slot,
            None => {
                if !add || next >= MAX_ATTRIBUTES {
                    continue;
                }
                let slot = next;
                next += 1;
                let base = format!("{prefix}.{slot:04}");
                out.push((format!("{base}.m_iAttributeDefinitionIndex"), FieldValue::Unsigned16(attribute as u16)));
                out.push((format!("{base}.m_nRefundableCurrency"), FieldValue::Signed32(0)));
                out.push((format!("{base}.m_bSetBonus"), FieldValue::Boolean(false)));
                slot
            }
        };
        let base = format!("{prefix}.{slot:04}");
        out.push((format!("{base}.m_iRawValue32"), FieldValue::Float(value)));
        out.push((format!("{base}.m_flInitialValue"), FieldValue::Float(value)));
    }
    if next != count {
        out.push((prefix.to_string(), FieldValue::Unsigned32(next as u32)));
    }
}

/// Skin und gewählte Sticker im Attribut-Array `prefix` setzen.
fn paint_attributes(entity: &Entity, prefix: &str, paint: &Paint, out: &mut Vec<(String, FieldValue)>) {
    let count = (prop(entity, prefix).unwrap_or(0) as usize).min(MAX_ATTRIBUTES);
    let known: Vec<_> =
        (0..count).map(|slot| prop(entity, &format!("{prefix}.{slot:04}.m_iAttributeDefinitionIndex"))).collect();
    let mut wishes = paint_wishes(paint);
    if let Some(stickers) = &paint.stickers {
        wishes.extend(sticker_wishes(stickers, paint.def, paint.legacy));
    }
    attribute_fields(&known, prefix, &wishes, out);
}

fn item_fields(prefix: &str, paint: &Paint, quality: i32, out: &mut Vec<(String, FieldValue)>) {
    out.push((format!("{prefix}.m_iEntityQuality"), FieldValue::Signed32(quality)));
    out.push((format!("{prefix}.m_iItemIDHigh"), FieldValue::Unsigned32((paint.item_id >> 32) as u32)));
    out.push((format!("{prefix}.m_iItemIDLow"), FieldValue::Unsigned32(paint.item_id as u32)));
    out.push((format!("{prefix}.m_szCustomName"), FieldValue::String(SKIN_TAG.to_string())));
}

/// In der Demo registrierte Handskelette. Eine fehlende Registrierung
/// kann CS2 erst beim nächsten Sprung in der Wiedergabe beenden.
pub fn registered_knives(ctx: &Context) -> BTreeSet<u32> {
    let Some(table) = ctx.string_tables().iter().find(|table| table.name() == "AnimAssetData") else {
        return BTreeSet::new();
    };
    let assets: BTreeSet<_> = table.iter().map(|row| row.key()).collect();
    KNIVES.iter().filter_map(|&(id, path)| {
        let folder = path.rsplit('/').nth(1)?;
        assets.contains(format!("animation/skeletons/weapons/{folder}.vnmskel").as_str()).then_some(id)
    }).collect()
}

/// Nur Zahlen aus dem TecMon-Katalog (ByMykel/CSGO-API, MIT, 2026-11-17).
/// Je Zeile dieselbe Lackierung, für Doppler zusätzlich identisches Paintkit
/// (Phasen bleiben getrennt). Kein Raten bei neuen Modellen oder Lackierungen.
fn finishes() -> &'static [Vec<[u32; 2]>] {
    static ROWS: std::sync::OnceLock<Vec<Vec<[u32; 2]>>> = std::sync::OnceLock::new();
    ROWS.get_or_init(|| serde_json::from_str(include_str!("knife-finishes.json")).expect("checked knife catalog"))
}

pub fn compatible_knife(owner: &str, paint: Paint, available: &BTreeSet<u32>) -> Option<Paint> {
    if available.contains(&paint.def) {
        return Some(paint);
    }
    let row = finishes().iter().find(|r| r.contains(&[paint.def, paint.paint]))?;
    let &[def, kit] = row.iter().find(|[id, _]| available.contains(id))?;
    let mut replacement = Paint { def, paint: kit, ..paint };
    replacement.item_id = item_id(owner, "knife", &replacement);
    Some(replacement)
}

/// Aktuelle Demos verwenden den Token von weapon_knife_… bzw. weapon_bayonet.
/// Das numerische Schema nur für Demos erhalten, die es selbst verwenden.
fn knife_subclass(def: u32, original: u32, token: Option<u64>) -> u32 {
    if token == Some(string_token(&original.to_string()) as u64) {
        return string_token(&def.to_string());
    }
    string_token(&format!("weapon_{}", killfeed_name(def).expect("validated knife")))
}

/// Nur die neutrale, vom Client animierte Messerklasse kann das Modell
/// ohne fremde Animationsdaten wechseln. Niemals einen fremden Graphen
/// oder eine Pose mit einer neuen Geometrie kombinieren.
fn neutral_knife(entity: &Entity) -> bool {
    entity.class().name() == "CKnife"
        && prop(entity, "CBodyComponent.m_animationController.m_hGraphDefinitionAG2").unwrap_or(0) == 0
        && prop(entity, "CBodyComponent.m_animationController.m_primaryGraphId").unwrap_or(0) == 0
        && prop(entity, "CBodyComponent.m_animationController.m_nSerializePoseRecipeVersionAG2")
            .is_none_or(|v| v == u64::MAX)
        && prop(entity, "CBodyComponent.m_animationController.m_hSequence").unwrap_or(0) <= 1
}

fn knife_identity_fields(paint: &Paint, original: u32, token: Option<u64>, out: &mut Vec<(String, FieldValue)>) {
    out.push(("m_AttributeManager.m_Item.m_iItemDefinitionIndex".into(), FieldValue::Unsigned16(paint.def as u16)));
    out.push(("m_nSubclassID".into(), FieldValue::Unsigned32(knife_subclass(paint.def, original, token))));
    item_fields("m_AttributeManager.m_Item", paint, if paint.def == 42 || paint.def == 59 { 0 } else { 3 }, out);
}

/// Seite (0 = T, 1 = CT) des Spielers, der die Waffe gerade trägt.
fn holder_side(ctx: &Context, entity: &Entity) -> Option<usize> {
    let handle = prop(entity, "m_hOwnerEntity")? as usize;
    let pawn = ctx.entities().get_by_handle(handle).ok()?;
    match prop(pawn, "m_iTeamNum")? {
        2 => Some(0),
        3 => Some(1),
        _ => None,
    }
}

/// Seite eines Spielers über seinen Controller.
fn owner_side(ctx: &Context, steamid: &str) -> Option<usize> {
    let controller = ctx.entities().iter().find(|e| {
        e.class().name() == "CCSPlayerController" && prop(e, "m_steamID").is_some_and(|id| id.to_string() == steamid)
    })?;
    match prop(controller, "m_iTeamNum")? {
        2 => Some(0),
        3 => Some(1),
        _ => None,
    }
}

/// Gewünschte Felder einer Waffe oder eines Messers mit getauschtem Skin.
pub fn weapon_fields(
    skins: &HashMap<String, PlayerSkins>,
    ctx: &Context,
    entity: &Entity,
    owner: &str,
    recorded_team: Option<u64>,
    out: &mut Vec<(String, FieldValue)>,
) -> bool {
    if skins.is_empty() {
        return false;
    }
    let Some(def) = prop(entity, "m_AttributeManager.m_Item.m_iItemDefinitionIndex") else {
        return false;
    };
    let Some(player) = skins.get(owner) else {
        return false;
    };
    if is_knife(def) {
        // Seite: Träger der Waffe, sonst Team des Besitzers (frisch erzeugtes Messer), sonst Standard-Messer.
        let side = recorded_team.and_then(|n| match n { 2 => Some(0), 3 => Some(1), _ => None })
            .or_else(|| holder_side(ctx, entity)).or_else(|| owner_side(ctx, owner)).or_else(|| default_side(def));
        let paint = match side {
            Some(side) => player.knife[side],
            // Seite unbekannt: nur tauschen, wenn beide Seiten dasselbe Messer haben.
            None => player.knife[0].filter(|p| player.knife[1] == Some(*p)),
        };
        let Some(paint) = paint else {
            return false;
        };
        let Some(model) = knife_model(paint.def).map(resource_id) else { return false };
        let current = prop(entity, MODEL_FIELD).unwrap_or(0);
        if current != model {
            if !neutral_knife(entity) || current == 0 || !KNIVES.iter().any(|(_, path)| resource_id(path) == current) {
                return false;
            }
            out.push((MODEL_FIELD.into(), FieldValue::Unsigned64(model)));
        }
        knife_identity_fields(&paint, def as u32, prop(entity, "m_nSubclassID"), out);
        paint_attributes(entity, ATTRIBUTE_PREFIX, &paint, out);
        fallback_fields(&paint, out);
        return true;
    }
    let Some(paint) = player.weapons.get(&def) else {
        return false;
    };
    item_fields("m_AttributeManager.m_Item", paint, 0, out);
    paint_attributes(entity, ATTRIBUTE_PREFIX, paint, out);
    fallback_fields(paint, out);
    if let Some(legacy) = paint.legacy {
        legacy_fields(entity, legacy, out);
    }
    true
}

const LEGACY_BODYGROUP: &str = "CBodyComponent.m_skeletonInstance.m_modelState.m_nBodyGroupChoices.0000";

/// Altes oder neues Waffenmodell. Echte Demos: alte Skins haben Bodygroup 0 = 1 und
/// Mesh-Maske 2, neue 0 und 1. CS2 baut das Modell in der Hand aus der Bodygroup;
/// nur die Maske zu setzen ergab ein neues Modell mit Textur fürs alte.
fn legacy_fields(entity: &Entity, legacy: u8, out: &mut Vec<(String, FieldValue)>) {
    out.push((
        "CBodyComponent.m_skeletonInstance.m_modelState.m_MeshGroupMask".into(),
        FieldValue::Unsigned64(if legacy == 1 { 2 } else { 1 }),
    ));
    if entity.get_property(LEGACY_BODYGROUP).is_ok() {
        out.push((LEGACY_BODYGROUP.into(), FieldValue::Signed32(legacy as i32)));
    }
}

fn fallback_fields(paint: &Paint, out: &mut Vec<(String, FieldValue)>) {
    out.push(("m_nFallbackPaintKit".into(), FieldValue::Signed32(paint.paint as i32)));
    out.push(("m_nFallbackSeed".into(), FieldValue::Signed32(paint.seed as i32)));
    out.push(("m_flFallbackWear".into(), FieldValue::Float(paint.wear)));
}

const GLOVE_FIELDS: [&str; 8] = [
    "m_EconGloves.m_iItemDefinitionIndex",
    "m_EconGloves.m_bInitialized",
    "m_EconGloves.m_iEntityLevel",
    "m_EconGloves.m_iEntityQuality",
    "m_EconGloves.m_iItemIDHigh",
    "m_EconGloves.m_iItemIDLow",
    "m_EconGloves.m_szCustomName",
    "m_nEconGlovesChanged",
];

/// Trägt der Pawn gerade TecMon-Handschuhe (markierte Item-ID)?
fn tecmon_gloves(entity: &Entity) -> bool {
    prop(entity, "m_EconGloves.m_iItemIDHigh").is_some_and(is_tecmon_id_high)
}

/// Echte Handschuhe des Pawns, um sie auf der Seite ohne Wunsch wiederherzustellen.
fn glove_snapshot(entity: &Entity) -> Vec<(String, FieldValue)> {
    let mut out: Vec<(String, FieldValue)> = GLOVE_FIELDS
        .iter()
        .filter_map(|name| entity.get_property(name).ok().map(|v| (name.to_string(), v.clone())))
        .collect();
    let count = (prop(entity, GLOVE_PREFIX).unwrap_or(0) as usize).min(MAX_ATTRIBUTES);
    out.push((GLOVE_PREFIX.to_string(), FieldValue::Unsigned32(count as u32)));
    for slot in 0..count {
        for field in ["m_iAttributeDefinitionIndex", "m_iRawValue32", "m_flInitialValue", "m_nRefundableCurrency", "m_bSetBonus"] {
            let name = format!("{GLOVE_PREFIX}.{slot:04}.{field}");
            if let Ok(value) = entity.get_property(&name) {
                out.push((name, value.clone()));
            }
        }
    }
    out
}

/// Standard-Handschuhe (keine Econ-Handschuhe), falls die echten unbekannt sind.
fn plain_gloves() -> Vec<(String, FieldValue)> {
    vec![
        ("m_EconGloves.m_iItemDefinitionIndex".into(), FieldValue::Unsigned16(0)),
        ("m_EconGloves.m_bInitialized".into(), FieldValue::Boolean(false)),
        ("m_EconGloves.m_iEntityLevel".into(), FieldValue::Unsigned32(0)),
        ("m_EconGloves.m_iEntityQuality".into(), FieldValue::Signed32(-1)),
        ("m_EconGloves.m_iItemIDHigh".into(), FieldValue::Unsigned32(0)),
        ("m_EconGloves.m_iItemIDLow".into(), FieldValue::Unsigned32(0)),
        ("m_EconGloves.m_szCustomName".into(), FieldValue::String(String::new())),
        (GLOVE_PREFIX.to_string(), FieldValue::Unsigned32(0)),
        ("m_nEconGlovesChanged".into(), FieldValue::Unsigned8(1)),
    ]
}

/// Echte Handschuhe je Spieler und Seite (Team 2/3).
pub type GloveOriginals = HashMap<(String, u64), Vec<(String, FieldValue)>>;

/// Gewünschte Handschuh-Felder eines Pawns (`m_EconGloves`). Gibt zurück, ob der Pawn
/// danach Econ-Handschuhe trägt (`None`, wenn nichts zu tun ist).
pub fn glove_fields(
    player: &PlayerSkins,
    steamid: &str,
    team: u64,
    entity: &Entity,
    originals: &mut GloveOriginals,
    out: &mut Vec<(String, FieldValue)>,
) -> Option<bool> {
    let side = match team {
        2 => 0,
        3 => 1,
        _ => return None,
    };
    if player.glove.iter().all(Option::is_none) {
        return None;
    }
    let Some(paint) = player.glove[side] else {
        // Seite ohne Wunsch: echte Handschuhe merken bzw. nach einem Seitenwechsel zurückholen.
        let key = (steamid.to_string(), team);
        if !tecmon_gloves(entity) {
            originals.insert(key, glove_snapshot(entity));
            return None;
        }
        let restore = originals.get(&key).cloned().unwrap_or_else(plain_gloves);
        let econ = restore
            .iter()
            .any(|(name, value)| name == "m_EconGloves.m_iItemDefinitionIndex" && *value != FieldValue::Unsigned16(0));
        out.extend(restore);
        if !out.iter().any(|(name, _)| name == "m_nEconGlovesChanged") {
            out.push(("m_nEconGlovesChanged".into(), FieldValue::Unsigned8(1)));
        }
        return Some(econ);
    };
    out.push(("m_EconGloves.m_iItemDefinitionIndex".into(), FieldValue::Unsigned16(paint.def as u16)));
    out.push(("m_EconGloves.m_bInitialized".into(), FieldValue::Boolean(true)));
    out.push(("m_EconGloves.m_iEntityLevel".into(), FieldValue::Unsigned32(1)));
    item_fields("m_EconGloves", &paint, 3, out);
    paint_attributes(entity, GLOVE_PREFIX, &paint, out);
    // Zähler, an dem der Client neue Handschuhe erkennt.
    out.push(("m_nEconGlovesChanged".into(), FieldValue::Unsigned8(if team == 3 { 1 } else { 2 })));
    Some(true)
}

/// Für `compare`: Felder, die der Skin-Tausch ändern darf.
pub fn is_skin_field(name: &str) -> bool {
    name.starts_with("m_AttributeManager.m_Item.")
        || name.starts_with("m_EconGloves.")
        || name == "m_nEconGlovesChanged"
        || name.starts_with("m_nFallback")
        || name == "m_flFallbackWear"
        || name == "m_nSubclassID"
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::SkinRequest;

    fn req(kind: &str, def: u32, side: Option<&str>, paint: u32) -> SkinRequest {
        SkinRequest { kind: kind.into(), def, side: side.map(Into::into), paint_kit: paint, seed: 1, wear: 0.1, legacy: None, stickers: None }
    }

    #[test]
    fn missing_skeleton_keeps_the_finish_or_keeps_the_original() {
        let models = BTreeSet::from([42, 59, 507, 509, 515, 519]);
        let m9 = Paint { def: 508, paint: 562, seed: 8, wear: 0.01, legacy: None, stickers: None, item_id: 1 };
        let lore = compatible_knife("1", m9, &models).unwrap();
        assert_eq!((lore.def, lore.paint, lore.seed, lore.wear), (507, 561, 8, 0.01));
        assert_eq!(lore.item_id, item_id("1", "knife", &lore));
        let phase = compatible_knife("1", Paint { paint: 568, ..m9 }, &models).unwrap();
        assert_eq!((phase.def, phase.paint), (507, 568));
        assert_eq!(compatible_knife("1", m9, &BTreeSet::from([508])), Some(m9));
        assert_eq!(compatible_knife("1", m9, &BTreeSet::from([42, 59, 519])), None);
        let mut unique = BTreeSet::new();
        for row in finishes() {
            let mut ids = BTreeSet::new();
            for &[id, kit] in row {
                assert!(id >= 500 && is_knife(id.into()) && ids.insert(id));
                assert!(unique.insert((id, kit)));
            }
        }
        assert_eq!(unique.len(), 576);
    }

    #[test]
    fn knife_models_match_real_demo() {
        assert_eq!(resource_id(knife_model(507).unwrap()), 1494623824775979189);
        assert_eq!(resource_id(knife_model(515).unwrap()), 13478092056631755737);
        assert_eq!(resource_id(knife_model(42).unwrap()), 10602312940084141493);
        assert_eq!(resource_id(knife_model(59).unwrap()), 7398392065489137260);
        assert_eq!(knife_subclass(507, 59, Some(609768950)), 4264343173);
        assert_eq!(knife_subclass(519, 507, Some(4264343173)), 1485632617);
        assert_eq!(knife_subclass(59, 519, Some(1485632617)), 609768950);
        assert_eq!(knife_subclass(507, 59, Some(string_token("59") as u64)), 1731408398);
        assert_eq!(string_token("61"), 2343690088);
    }

    #[test]
    fn knife_identity_keeps_animation_fields_untouched() {
        for def in [42, 59, 507, 508, 515] {
            let paint = Paint { def, paint: 0, seed: 0, wear: 0.01, legacy: None, stickers: None, item_id: 123 };
            let mut fields = Vec::new();
            knife_identity_fields(&paint, 59, Some(609768950), &mut fields);
            assert!(fields.contains(&("m_AttributeManager.m_Item.m_iItemDefinitionIndex".into(), FieldValue::Unsigned16(def as u16))));
            assert!(fields.contains(&("m_nSubclassID".into(), FieldValue::Unsigned32(knife_subclass(def, 59, None)))));
            assert!(fields.contains(&("m_AttributeManager.m_Item.m_szCustomName".into(), FieldValue::String("www.TecMon.Online".into()))));
            assert!(!fields.iter().any(|(name, _)| name.starts_with("CBodyComponent.")));
        }
    }

    #[test]
    fn skins_are_checked() {
        let id = "76561197992597660";
        let ok = player_skins(id, &[req("weapon", 7, None, 180), req("knife", 507, Some("t"), 0), req("glove", 5030, None, 10037)])
            .unwrap();
        assert!(ok.weapons.contains_key(&7));
        assert!(ok.knife[0].is_some() && ok.knife[1].is_none());
        assert!(ok.glove[0].is_some() && ok.glove[1].is_some());
        assert!(player_skins(id, &[req("weapon", 500, None, 1)]).is_err());
        // Waffe ohne Skin (skin-vanilla-v1) ist erlaubt, aber nicht mit altem/neuem Skin-Modell.
        assert_eq!(player_skins(id, &[req("weapon", 7, None, 0)]).unwrap().weapons[&7].paint, 0);
        let vanilla_legacy = crate::SkinRequest { legacy: Some(1), ..req("weapon", 7, None, 0) };
        assert!(player_skins(id, &[vanilla_legacy]).is_err());
        assert!(player_skins(id, &[req("knife", 7, None, 0)]).is_err());
        assert!(player_skins(id, &[req("glove", 5030, Some("x"), 1)]).is_err());
        assert!(player_skins(id, &[req("sticker", 1, None, 1)]).is_err());
    }

    #[test]
    fn killfeed_names_cover_every_knife() {
        for (def, _) in KNIVES {
            assert!(killfeed_name(def).is_some(), "Messer {def} fehlt im Killfeed");
        }
        assert!(is_knife_kill("knife_t") && is_knife_kill("bayonet") && !is_knife_kill("glock"));
        // Echte Demo: Glock ohne Skin = 0xF000000000000004.
        let p = Paint { def: 4, paint: 0, seed: 0, wear: 0.0, legacy: None, stickers: None, item_id: 0 };
        assert_eq!(faux_item_id(&p), 17293822569102704644);
        let k = Paint { def: 507, paint: 38, ..p };
        assert_eq!(faux_item_id(&k), 0xF000_0000_0026_01FB);
    }

    #[test]
    fn item_ids_are_stable_and_marked() {
        let p = Paint { def: 7, paint: 180, seed: 1, wear: 0.1, legacy: None, stickers: None, item_id: 0 };
        assert_eq!(item_id("1", "weapon", &p), item_id("1", "weapon", &p));
        assert_ne!(item_id("1", "weapon", &p), item_id("2", "weapon", &p));
        let id = item_id("1", "weapon", &p);
        assert!(is_tecmon_id_high(id >> 32));
        // Keine Faux-ID: sonst liest CS2 Definition/Paintkit aus der ID.
        assert_ne!(id >> 60, 0xF);
    }

    #[test]
    fn stickers_are_checked_and_change_the_item_id() {
        let with = |kind, def, stickers| SkinRequest { stickers: Some(stickers), ..req(kind, def, None, 180) };
        let one = player_skins("1", &[with("weapon", 7, [7890, 0, 0, 0, 12730])]).unwrap().weapons[&7];
        assert_eq!(one.stickers, Some([7890, 0, 0, 0, 12730]));
        let none = player_skins("1", &[req("weapon", 7, None, 180)]).unwrap().weapons[&7];
        assert_ne!(one.item_id, none.item_id);
        assert!(player_skins("1", &[with("weapon", 7, [0; 5])]).is_err());
        assert!(player_skins("1", &[with("weapon", 7, [100_001, 0, 0, 0, 0])]).is_err());
        assert!(player_skins("1", &[with("knife", 507, [1, 0, 0, 0, 0])]).is_err());
        assert!(player_skins("1", &[with("glove", 5030, [1, 0, 0, 0, 0])]).is_err());
    }

    #[test]
    fn stickers_replace_the_real_ones_and_share_the_attribute_list_with_the_skin() {
        // Echte P250 aus einer Demo (gekürzt): Sticker 2 gedreht und verschoben, Sticker 5 vorhanden.
        let known: Vec<_> = [6, 7, 8, 117, 120, 129, 280, 281, 291].map(Some).to_vec();
        let paint = Paint {
            def: 36, paint: 5, seed: 1, wear: 0.1, legacy: None, stickers: Some([103, 7888, 0, 0, 0]), item_id: 0,
        };
        let mut wishes = paint_wishes(&paint);
        wishes.extend(sticker_wishes(&paint.stickers.unwrap(), paint.def, paint.legacy));
        let mut out = Vec::new();
        attribute_fields(&known, "a", &wishes, &mut out);
        let raw = |slot: usize| {
            let name = format!("a.{slot:04}.m_iRawValue32");
            let hits: Vec<_> = out.iter().filter(|(n, _)| *n == name).collect();
            assert_eq!(hits.len(), 1, "Platz {slot} genau einmal");
            match hits[0].1 { FieldValue::Float(v) => v, _ => panic!() }
        };
        assert_eq!(raw(3).to_bits(), 7888);
        assert_eq!((raw(4), raw(6), raw(7)), (0.0, 0.0, 0.0));
        assert_eq!(raw(5).to_bits(), 0, "echter Sticker 5 ist weg");
        assert_eq!(raw(8).to_bits(), 1, "Sticker 2 sitzt wieder auf seinem Platz");
        // Neu: Sticker 1 samt Stelle, hinten angehängt.
        assert!(out.contains(&("a.0009.m_iAttributeDefinitionIndex".into(), FieldValue::Unsigned16(113))));
        assert_eq!(raw(9).to_bits(), 103);
        assert!(out.contains(&("a.0010.m_iAttributeDefinitionIndex".into(), FieldValue::Unsigned16(290))));
        assert!(out.contains(&("a".into(), FieldValue::Unsigned32(11))));
    }

    #[test]
    fn five_stickers_fit_on_a_bare_weapon() {
        let paint = Paint {
            def: 7, paint: 180, seed: 1, wear: 0.1, legacy: None, stickers: Some([1, 2, 3, 4, 5]), item_id: 0,
        };
        let mut wishes = paint_wishes(&paint);
        wishes.extend(sticker_wishes(&paint.stickers.unwrap(), paint.def, paint.legacy));
        let mut out = Vec::new();
        attribute_fields(&[], "a", &wishes, &mut out);
        assert!(out.contains(&("a".into(), FieldValue::Unsigned32(15))));
        let ids: Vec<_> = out.iter().filter(|(n, _)| n.ends_with("DefinitionIndex")).map(|(_, v)| v.clone()).collect();
        let expected = [6, 7, 8, 113, 290, 117, 291, 121, 292, 125, 293, 129, 294, 286, 287].map(FieldValue::Unsigned16);
        assert_eq!(ids, expected);
    }

    #[test]
    fn the_fifth_sticker_never_lands_on_another_one() {
        for def in WEAPONS {
            assert_eq!(FIFTH_SPOTS.iter().filter(|(d, ..)| *d == def).count(), 1, "Waffe {def}");
            for legacy in [None, Some(0), Some(1)] {
                let (spot, x, y) = fifth_spot(def, legacy);
                // Stellen 0 bis 3 gehören den Plätzen 1 bis 4: dort nur mit Versatz, mindestens
                // 85 % der schmalsten Stickerbreite (SSG 08, Scale 25 = 0,040).
                assert!(spot > 3 || x.abs().max(y.abs()) >= 0.034, "Waffe {def}: {spot} {x} {y}");
                assert!(spot < 8 && x.abs() < 0.4 && y.abs() < 0.4);
            }
        }
        // AK-47 am alten Modell: anderer Versatz als am neuen.
        assert_ne!(fifth_spot(7, Some(0)), fifth_spot(7, Some(1)));
    }

    #[test]
    fn an_empty_fifth_slot_writes_no_offset() {
        let wishes = sticker_wishes(&[1, 0, 0, 0, 0], 7, Some(0));
        assert!(wishes.iter().all(|(id, v, add)| !matches!(id, 278..=287) || (*v == 0.0 && !add)));
    }
}
