import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import { SPRITES } from "./sprites";
import { audioEngine, playSfx, trackById, TRACKS, DEFAULT_AUDIO, type AudioPrefs, type SfxKind, type TrackId } from "./audio";

const spr = (name: string) => SPRITES[name] ?? "";

type Gender = "F" | "M";
type Scene = "home" | "bath" | "restaurant" | "bedroom" | "garden" | "street" | "runway" | "studio" | "park";
type Tab = "care" | "bag" | "shop" | "dress" | "park" | "dex" | "mine" | "guide" | "music";
type GenderChoice = Gender | "random";
type ParkGame = "none" | "bubble" | "star" | "arrow" | "race" | "bond";

interface FormDef { id: string; name: string; cn: string; stage: string; cond: string }
const F = (id: string, name: string, cn: string, stage: string, cond: string): FormDef => ({ id, name, cn, stage, cond });

const FEMALE_LINE: FormDef[] = [
  F("niinitchi", "Niinitchi", "妮妮吉", "婴儿期", "孵化约1小时"),
  F("lionetchi", "Lionetchi", "狮子吉", "儿童期", "开心度10–20"),
  F("otamatchi", "Otamatchi", "小蝌蚪吉", "儿童期", "开心度0–9"),
  F("labilatchi", "Labilatchi", "拉比拉吉", "青年期", "开心度15–20，或DIY多次"),
  F("teftetchi", "Teftetchi", "特芙特吉", "青年期", "开心度6–14，或常喂零食"),
  F("tustustchi", "Tustustchi", "图斯图斯吉", "青年期", "开心度0–5，或街机大成功多次"),
  F("neliatchi", "Neliatchi", "奈莉亚吉", "成年友好期", "Labilatchi线 · 一直被细心照顾"),
  F("milktchi", "Milktchi", "牛奶吉", "成年友好期", "Labilatchi线 · 偶尔错过呼唤"),
  F("momotchi", "Momotchi", "桃桃吉", "成年友好期", "Labilatchi线 · 经常自己玩耍"),
  F("woopatchi", "Woopatchi", "乌帕吉", "成年友好期", "Teftetchi线 · 一直被细心照顾"),
  F("memetchi", "Memetchi", "美眉吉", "成年友好期", "Teftetchi线 · 偶尔错过呼唤"),
  F("picochutchi", "Picochutchi", "皮可啾吉", "成年友好期", "Teftetchi线 · 经常自己玩耍"),
  F("mimitchi", "Mimitchi", "咪咪吉", "成年友好期", "Tustustchi线 · 一直被细心照顾"),
  F("unimarutchi", "Unimarutchi", "呼啦吉", "成年友好期", "Tustustchi线 · 偶尔错过呼唤"),
  F("sebiretchi", "Sebiretchi", "背刺吉", "成年友好期", "Tustustchi线 · 经常自己玩耍"),
];
const MALE_LINE: FormDef[] = [
  F("yooyutchi", "Yooyutchi", "悠悠吉", "婴儿期", "孵化约1小时"),
  F("welcotchi", "Welcotchi", "欢迎吉", "儿童期", "开心度10以上"),
  F("mitumarutchi", "Mitsumarutchi", "三丸吉", "儿童期", "开心度9以下"),
  F("kuriritchi", "Kuriritchi", "栗栗吉", "青年期", "开心度15–20，或DIY多次"),
  F("gunchitchi", "Gunchitchi", "军吉", "青年期", "开心度6–14，或常喂零食"),
  F("curltchi", "Curltchi", "卷卷吉", "青年期", "开心度0–5，或街机大成功多次"),
  F("mametchi", "Mametchi", "麻美吉", "成年友好期", "Kuriritchi线 · 一直被细心照顾"),
  F("weeptchi", "Weeptchi", "哭哭吉", "成年友好期", "Kuriritchi线 · 偶尔错过呼唤"),
  F("simagurutchi", "Shimagurutchi", "条纹吉", "成年友好期", "Kuriritchi线 · 经常自己玩耍"),
  F("kuchipatchi", "Kuchipatchi", "大嘴吉", "成年友好期", "Gunchitchi线 · 一直被细心照顾"),
  F("shykutchi", "Shykutchi", "害羞吉", "成年友好期", "Gunchitchi线 · 偶尔错过呼唤"),
  F("bigsmile", "Bigsmile", "大笑吉", "成年友好期", "Gunchitchi线 · 经常自己玩耍"),
  F("kikitchi", "Kikitchi", "奇奇吉", "成年友好期", "Curltchi线 · 一直被细心照顾"),
  F("unimarutchi", "Unimarutchi", "呼啦吉", "成年友好期", "Curltchi线 · 偶尔错过呼唤"),
  F("gozarutchi", "Gozarutchi", "忍者吉", "成年友好期", "Curltchi线 · 经常自己玩耍"),
];
const SANRIO_FORMS: FormDef[] = [
  F("mame-kitty", "Mame Kitty", "凯蒂麻美吉", "三丽鸥成年形态 ♂", "成年前最常用凯蒂系关键食物/玩具"),
  F("patchi-purin", "Patchi Purin", "布丁大嘴吉", "三丽鸥成年形态 ♂", "成年前最常用布丁狗包"),
  F("hangyodon-sebiretchi", "Hangyodon Sebiretchi", "汉顿背刺吉", "三丽鸥成年形态 ♀", "成年前最常吃汉顿面包"),
  F("little-unimarutchi", "Little Unimarutchi", "双子呼啦吉", "三丽鸥成年形态 ♀", "成年前最常吃星星薄饼"),
  F("usahana-memetchi", "Usahana Memetchi", "花兔美眉吉", "三丽鸥成年形态 ♀", "成年前最常吃花花冰糕"),
  F("mymelo-lovelitchi", "MyMelo Lovelitchi", "美乐拉芙琳吉", "三丽鸥成年形态 ♀", "成年前最常吃美乐蒂草莓"),
  F("kuromi-melodytchi", "Kuromi Melodytchi", "酷洛米旋律吉", "三丽鸥成年形态 ♀", "成年前最常用酷洛米日记"),
  F("cogimyun-woopatchi", "Cogimyun Woopatchi", "麦粉蝾螈吉", "三丽鸥成年形态 ♀", "成年前最常吃麦粉棉花糖"),
  F("cinnamon-moriritchi", "Cinnamon Moriritchi", "玉桂森森吉", "三丽鸥成年形态 ♀", "成年前最常用玉桂狗茶杯/智慧树沙拉"),
  F("pochacco-mimitchi", "Pochacco Mimitchi", "帕恰咪咪吉", "三丽鸥成年形态 ♀", "成年前最常吃帕恰狗饭团"),
];
const ALL_FORMS = [...FEMALE_LINE, ...MALE_LINE, ...SANRIO_FORMS];
const formById = (id: string) => ALL_FORMS.find((f) => f.id === id) ?? FEMALE_LINE[0]!;
const DEX_ENTRIES = [
  ...FEMALE_LINE.map((form) => ({ form, line: "female" as const, lineLabel: "♀ 女性线" })),
  ...MALE_LINE.map((form) => ({ form, line: "male" as const, lineLabel: "♂ 男性线" })),
  ...SANRIO_FORMS.map((form) => ({ form, line: "sanrio" as const, lineLabel: "🎀 三丽鸥" })),
];

interface ItemDef { id: string; name: string; cat: string; price: number; keyTo?: string; desc: string }
const SHOP: ItemDef[] = [
  { id: "food-hangyodon-bread", name: "汉顿面包", cat: "主食", price: 60, keyTo: "hangyodon-sebiretchi", desc: "饱腹 +34" },
  { id: "food-tree-salad", name: "智慧树沙拉", cat: "主食", price: 70, keyTo: "cinnamon-moriritchi", desc: "饱腹 +34" },
  { id: "food-pochacco-onigiri", name: "帕恰狗饭团", cat: "主食", price: 60, keyTo: "pochacco-mimitchi", desc: "饱腹 +34" },
  { id: "food-strawberry-burger", name: "草莓汉堡", cat: "主食", price: 80, keyTo: "mame-kitty", desc: "饱腹 +34" },
  { id: "snack-flower-ice", name: "花花冰糕", cat: "零食", price: 40, keyTo: "usahana-memetchi", desc: "心情 +12" },
  { id: "snack-mymelo-strawberry", name: "美乐蒂草莓", cat: "零食", price: 45, keyTo: "mymelo-lovelitchi", desc: "心情 +12" },
  { id: "snack-cogimyun-cotton", name: "麦粉棉花糖", cat: "零食", price: 40, keyTo: "cogimyun-woopatchi", desc: "心情 +12" },
  { id: "snack-star-pancake", name: "星星薄饼", cat: "零食", price: 50, keyTo: "little-unimarutchi", desc: "心情 +12" },
  { id: "acc-bow-back", name: "蝴蝶结背饰", cat: "装扮", price: 180, desc: "" },
  { id: "acc-bear-bag", name: "小熊斜挎包", cat: "装扮", price: 150, desc: "" },
  { id: "acc-unicorn-back", name: "独角兽背饰", cat: "装扮", price: 200, desc: "" },
  { id: "acc-milk-doll", name: "牛奶公仔", cat: "装扮", price: 120, desc: "" },
  { id: "acc-kuromi-clip", name: "库洛发卡", cat: "装扮", price: 130, desc: "" },
  { id: "acc-v-helmet", name: "V字头盔", cat: "装扮", price: 160, desc: "" },
  { id: "acc-buddy-cushion", name: "伙伴靠垫", cat: "装扮", price: 110, desc: "" },
  { id: "acc-buddy-headband", name: "伙伴发箍", cat: "装扮", price: 140, desc: "" },
  { id: "acc-lace-band", name: "蕾丝发带", cat: "装扮", price: 150, desc: "" },
  { id: "acc-macaron", name: "毛绒马卡龙", cat: "装扮", price: 120, desc: "" },
  { id: "item-purin-bag", name: "布丁狗包", cat: "玩具", price: 160, keyTo: "patchi-purin", desc: "" },
  { id: "item-bow-box", name: "蝴蝶结盒", cat: "玩具", price: 150, keyTo: "mame-kitty", desc: "" },
  { id: "item-kuromi-diary", name: "酷洛米日记", cat: "玩具", price: 150, keyTo: "kuromi-melodytchi", desc: "" },
  { id: "item-cinnamon-cup", name: "玉桂狗茶杯", cat: "玩具", price: 140, keyTo: "cinnamon-moriritchi", desc: "" },
  { id: "fur-kitty-bus", name: "凯蒂巴士", cat: "家具", price: 400, desc: "" },
  { id: "fur-kitty-sofa", name: "凯蒂沙发", cat: "家具", price: 350, desc: "" },
  { id: "fur-buddy-cushion", name: "伙伴靠垫", cat: "家具", price: 300, desc: "" },
  { id: "fur-carousel", name: "伙伴旋转木马", cat: "家具", price: 500, desc: "" },
  { id: "room-buddy", name: "伙伴屋", cat: "房间", price: 600, desc: "" },
  { id: "room-kitty-party", name: "凯蒂派对屋", cat: "房间", price: 700, desc: "" },
];
const SHOP_CATS: { cat: string; title: string }[] = [
  { cat: "主食", title: "🍙 主食" }, { cat: "零食", title: "🍰 零食" }, { cat: "装扮", title: "🎀 装扮" },
  { cat: "玩具", title: "🧸 玩具" }, { cat: "家具", title: "🛋️ 家具" }, { cat: "房间", title: "🏠 房间" },
];
const FRIENDS = SANRIO_FORMS.map((f) => ({ id: f.id, name: f.cn }));
const CHARMS = [...FRIENDS,
  { id: "mametchi", name: "麻美吉" }, { id: "mimitchi", name: "咪咪吉" },
  { id: "kuchipatchi", name: "大嘴吉" }, { id: "memetchi", name: "美眉吉" },
  { id: "woopatchi", name: "乌帕吉" }, { id: "sebiretchi", name: "背刺吉" },
].map((f) => ({ ...f, img: `charm-${f.id}` }));
const KEY_COLORS = [
  { id: "rose", name: "玫红", value: "#c2185b" }, { id: "white", name: "白色", value: "#ffffff" },
  { id: "brown", name: "深棕", value: "#5d4037" }, { id: "purple", name: "紫色", value: "#7b1fa2" },
  { id: "mint", name: "薄荷绿", value: "#0f766e" }, { id: "gold", name: "金色", value: "#b8860b" },
  { id: "sky", name: "天空蓝", value: "#1565c0" }, { id: "black", name: "黑色", value: "#333333" },
];
const STICKER_SETS = [
  { id: "buddy", name: "伙伴组", items: ["mymelo-lovelitchi", "kuromi-melodytchi", "cinnamon-moriritchi", "patchi-purin"] },
  { id: "kitty", name: "凯蒂组", items: ["mame-kitty", "mimitchi", "memetchi", "momotchi"] },
  { id: "mymelokuromi", name: "美乐酷洛", items: ["mymelo-lovelitchi", "kuromi-melodytchi", "labilatchi", "shykutchi"] },
  { id: "cinnapurin", name: "玉桂布丁", items: ["cinnamon-moriritchi", "patchi-purin", "woopatchi", "kuchipatchi"] },
  { id: "twins", name: "双子花兔", items: ["little-unimarutchi", "usahana-memetchi", "unimarutchi", "picochutchi"] },
  { id: "hangpochacco", name: "汉顿帕恰", items: ["hangyodon-sebiretchi", "pochacco-mimitchi", "sebiretchi", "gozarutchi"] },
  { id: "classic", name: "拓麻经典", items: ["mametchi", "mimitchi", "kuchipatchi", "memetchi"] },
  { id: "cogimyun", name: "麦粉组", items: ["cogimyun-woopatchi", "milktchi", "niinitchi", "yooyutchi"] },
  { id: "none", name: "不贴", items: [] as string[] },
];
const SHELLS = [
  { id: "pink", name: "草莓粉", a: "#ffa4c4", b: "#f2528b", btn: "#fff0f6" },
  { id: "mint", name: "薄荷绿", a: "#7fe3c3", b: "#35b98f", btn: "#ecfff7" },
  { id: "lavender", name: "薰衣草紫", a: "#c4a7f5", b: "#9166d8", btn: "#f4efff" },
  { id: "sky", name: "天空蓝", a: "#8fd0ff", b: "#4a9fe0", btn: "#eef7ff" },
  { id: "peach", name: "蜜桃橘", a: "#ffb37e", b: "#f07f45", btn: "#fff4ea" },
  { id: "cream", name: "奶油黄", a: "#ffd97e", b: "#eda93c", btn: "#fff9e8" },
];
const SCENE_BG: Record<Scene, string> = {
  home: "linear-gradient(180deg,#fff3e2 0%,#ffe9d2 54%,#f7d9ae 55%,#efc891 100%)",
  bath: "linear-gradient(180deg,#dff4ff 0%,#c9ecff 55%,#a8dcf7 56%,#8fd0f2 100%)",
  restaurant: "linear-gradient(180deg,#fff6e0 0%,#ffedc4 55%,#f7d9a0 56%,#eec98c 100%)",
  bedroom: "linear-gradient(180deg,#2e2a55 0%,#453e78 55%,#574d94 56%,#665aa8 100%)",
  garden: "linear-gradient(180deg,#cdeffd 0%,#e4f9e8 55%,#a9e5b4 56%,#8fd69c 100%)",
  street: "linear-gradient(180deg,#ffe9f3 0%,#ffe0ee 50%,#d9c8f2 51%,#c3aee6 100%)",
  runway: "linear-gradient(180deg,#3a2440 0%,#5c3666 55%,#ff8fb8 56%,#ff6fa5 100%)",
  studio: "linear-gradient(180deg,#fff0f8 0%,#ffe0f0 55%,#ffc9e2 56%,#ffb3d6 100%)",
  park: "linear-gradient(180deg,#d8f3ff 0%,#ffeef7 55%,#ffd9ea 56%,#ffc4da 100%)",
};
const SCENE_NAME: Record<Scene, string> = { home: "家里", bath: "浴室", restaurant: "餐厅", bedroom: "卧室", garden: "花园", street: "巡游街道", runway: "时装秀T台", studio: "摄影棚", park: "三丽鸥乐园" };

interface Stats { hunger: number; happy: number; clean: number; energy: number; health: number; bond: number }
interface Pet {
  id: string; name: string; gender: Gender; formId: string; stage: number; xp: number; stats: Stats;
  keyUse: Record<string, number>; diy: number; snacks: number; games: number; walk: number; delivery: number; arcade: number;
  careMiss: number; equipped: string | null; marriedTo: string | null; gen: number; poop: boolean; sick: boolean; sleeping: boolean; bornAt: number;
  tint?: number; magicAcc?: string | null;
}
interface Game {
  coins: number; inventory: Record<string, number>; owned: string[]; room: string | null; furniture: string[];
  pets: Pet[]; activeId: string; unlocked: string[]; diary: { t: number; text: string }[];
  affinity: Record<string, number>; shell: string; deco: string; charm: string; lastSeen: number;
  keyColor?: string; stickerSet?: string; audio?: AudioPrefs; resetVersion?: number;
}
/** 存档世代号：旧存档没有这个标记时，首次打开自动重置为全新开局（用户要求重新玩）。 */
const RESET_VERSION = 1;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
function newPet(name: string, gen = 1, choice: GenderChoice = "random"): Pet {
  const gender: Gender = choice === "random" ? (Math.random() < 0.5 ? "F" : "M") : choice;
  return {
    id: Math.random().toString(36).slice(2, 9), name, gender, formId: gender === "F" ? "niinitchi" : "yooyutchi",
    stage: 0, xp: 0, stats: { hunger: 70, happy: 70, clean: 90, energy: 80, health: 95, bond: 20 },
    keyUse: {}, diy: 0, snacks: 0, games: 0, walk: 0, delivery: 0, arcade: 0, careMiss: 0,
    equipped: null, marriedTo: null, gen, poop: false, sick: false, sleeping: false, bornAt: Date.now(), tint: 0, magicAcc: null,
  };
}
function defaultGame(): Game {
  return {
    coins: 500, inventory: { "food-pochacco-onigiri": 2, "snack-mymelo-strawberry": 2 }, owned: [], room: null, furniture: [],
    pets: [], activeId: "", unlocked: [], diary: [], affinity: {}, shell: "pink", deco: "rhinestone", charm: "mame-kitty",
    lastSeen: Date.now(), keyColor: "#c2185b", stickerSet: "buddy",
    audio: { ...DEFAULT_AUDIO }, resetVersion: RESET_VERSION,
  };
}
const STAGE_XP = [25, 75, 150];
const STAGE_NAME = ["婴儿期", "儿童期", "青年期", "成年友好期"];
const dayOf = (p: Pet) => Math.max(1, Math.floor((Date.now() - p.bornAt) / 86400000) + 1);
function nextForm(p: Pet): string {
  const happy20 = p.stats.happy / 5;
  if (p.stage === 0) return p.gender === "F" ? (happy20 >= 10 ? "lionetchi" : "otamatchi") : (happy20 >= 10 ? "welcotchi" : "mitumarutchi");
  if (p.stage === 1) {
    let line = happy20 >= 15 ? 0 : happy20 >= 6 ? 1 : 2;
    if (p.diy >= 3) line = 0; else if (p.snacks >= 6) line = 1; else if (p.arcade >= 4) line = 2;
    return p.gender === "F" ? ["labilatchi", "teftetchi", "tustustchi"][line]! : ["kuriritchi", "gunchitchi", "curltchi"][line]!;
  }
  const keyEntries = Object.entries(p.keyUse).sort((a, b) => b[1] - a[1]);
  if (keyEntries[0] && keyEntries[0][1] >= 3) return keyEntries[0][0];
  const teenLine = ["labilatchi", "kuriritchi"].includes(p.formId) ? 0 : ["teftetchi", "gunchitchi"].includes(p.formId) ? 1 : 2;
  let tier = p.careMiss === 0 ? 0 : p.careMiss <= 3 ? 1 : 2;
  if (teenLine === 0 && p.walk >= 3 && p.careMiss <= 3) tier = 0;
  if (teenLine === 1 || teenLine === 2) tier = p.careMiss <= 1 ? 0 : p.careMiss <= 5 ? 1 : 2;
  if (teenLine === 1 && p.delivery >= 4 && p.careMiss <= 5) tier = 0;
  if (teenLine === 2 && p.arcade >= 6 && p.careMiss <= 5) tier = 0;
  const female = [["neliatchi", "milktchi", "momotchi"], ["woopatchi", "memetchi", "picochutchi"], ["mimitchi", "unimarutchi", "sebiretchi"]];
  const male = [["mametchi", "weeptchi", "simagurutchi"], ["kuchipatchi", "shykutchi", "bigsmile"], ["kikitchi", "unimarutchi", "gozarutchi"]];
  return (p.gender === "F" ? female : male)[teenLine]![tier]!;
}
const EXPRESSIONS = [
  { id: "happy", label: "高兴", face: "😊", extra: "💖" }, { id: "normal", label: "一般", face: "🙂", extra: "🎵" },
  { id: "unhappy", label: "不开心", face: "😕", extra: "💧" }, { id: "sad", label: "悲伤", face: "😢", extra: "💧" },
  { id: "hungry", label: "空腹", face: "🍙", extra: "💭" }, { id: "starving", label: "极度饥饿", face: "😖", extra: "🍙" },
  { id: "yawn", label: "哈欠", face: "🥱", extra: "💤" }, { id: "sleeping", label: "睡觉", face: "💤", extra: "🌙" },
  { id: "party", label: "HAPPY", face: "🎉", extra: "✨" }, { id: "poop", label: "想拉屎", face: "💩", extra: "🚽" },
  { id: "dirty", label: "污垢", face: "🫧", extra: "🟤" }, { id: "hurt", label: "受伤", face: "🩹", extra: "💧" },
  { id: "sick", label: "生病", face: "🤒", extra: "🌡️" },
];
function moodOf(p: Pet) {
  const s = p.stats;
  const pick = (id: string) => EXPRESSIONS.find((e) => e.id === id)!;
  if (p.sleeping) return pick("sleeping");
  if (p.sick) return pick("sick");
  if (s.health < 35) return pick("hurt");
  if (p.poop) return pick("poop");
  if (s.clean < 30) return pick("dirty");
  if (s.hunger < 15) return pick("starving");
  if (s.hunger < 40) return pick("hungry");
  if (s.energy < 25) return pick("yawn");
  if (s.happy >= 90) return pick("party");
  if (s.happy >= 65) return pick("happy");
  if (s.happy >= 40) return pick("normal");
  if (s.happy >= 20) return pick("unhappy");
  return pick("sad");
}
const CHAT_LINES = ["今天也想和你一起玩～", "你来啦！我等你好久了", "肚子有点想吃草莓了", "抱抱！", "我们去乐园看巡游吧", "你摸摸我，我就开心", "嘿嘿，你最好了", "想穿新装扮去时装秀"];
type ReactionKind = "eat" | "bath" | "clean" | "sleep" | "wake" | "medicine" | "petting" | "chat"
  | "play" | "dress" | "buy" | "room" | "friend" | "photo" | "parade" | "fashion" | "walk"
  | "delivery" | "greet" | "celebrate" | "hatch";
interface Reaction { kind: ReactionKind; itemId?: string; emoji?: string; floatText?: string; key: number }
interface MutateOpts { noEvolve?: boolean; reaction?: ReactionKind; itemId?: string; emoji?: string; floatText?: string; keepSheet?: boolean; sfx?: SfxKind }
type Mutate = (fn: (next: Game, p: Pet) => void, say?: string, toScene?: Scene, opts?: MutateOpts) => void;
interface Settlement { coins: number; xp: number; say: string; arcade?: boolean; bond?: number; affinityFriend?: string }
/** 名字留空时的默认名：挑一个和现有宠物不重名的，避免两只宝同名分不清。 */
function defaultPetName(g: Game): string {
  const used = new Set(g.pets.map((p) => p.name));
  for (const c of ["小团子", "小星星", "小布丁", "小云朵", "小草莓", "小月亮", "小泡泡"]) {
    if (!used.has(c)) return c;
  }
  return `小宝贝${g.pets.length + 1}`;
}
const SHEET_TITLES: Record<Tab | "hatch", string> = {
  care: "🤲 照顾", bag: "🎒 背包", shop: "🛍️ 商店", dress: "🎀 换装",
  park: "🎡 三丽鸥乐园", dex: "🐾 图鉴", mine: "💗 我的", hatch: "🥚 孵化", guide: "📖 攻略", music: "🎵 音乐",
};
/** 蛋内反应与音效一一对应，动作和声音同步 */
const REACTION_SFX: Record<ReactionKind, SfxKind> = {
  eat: "eat", bath: "bath", clean: "clean", sleep: "sleep", wake: "wake",
  medicine: "medicine", petting: "petting", chat: "chat", play: "play",
  dress: "dress", buy: "buy", room: "room", friend: "friend", photo: "photo",
  parade: "parade", fashion: "fashion", walk: "walk", delivery: "eat",
  greet: "greet", celebrate: "celebrate", hatch: "hatch",
};
const card = "rounded-[24px] border border-[var(--border)] bg-white p-3.5 shadow-[0_2px_10px_rgba(242,82,139,.07)]";
/** 防误触点按守卫：记录按下位置，移动超过 12px 就不算点按。
 *  在弹窗里上下滑动时手指划过输入框占位按钮，不会把它点开弹键盘；
 *  真正轻点（几乎不动）才触发。键盘 Enter/空格激活没有 pointer 记录，照常通过。 */
function useTapGuard() {
  const tap = useRef({ x: 0, y: 0, max: 0, down: false });
  return {
    onPointerDown: (e: ReactPointerEvent) => { tap.current = { x: e.clientX, y: e.clientY, max: 0, down: true }; },
    onPointerMove: (e: ReactPointerEvent) => {
      if (!tap.current.down) return;
      tap.current.max = Math.max(tap.current.max, Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y));
    },
    onPointerCancel: () => { tap.current.max = 999; tap.current.down = false; },
    onPointerUp: () => { tap.current.down = false; },
    /** click 时调用：是轻点返回 true；滑动误触返回 false。调用后重置。 */
    isTap: () => { const ok = tap.current.max <= 12; tap.current.max = 0; return ok; },
  };
}

/** 滚动时自动失焦收键盘：手指拖动超过 14px / 鼠标拖动 / 滚轮滚动时，
 *  若有文字输入框正聚焦就让它失焦。只认真实手势，键盘弹出时浏览器
 *  自动把输入框滚进视野、搜索过滤导致内容变矮的 scrollTop 钳制都不误伤。 */
function useScrollBlurInput() {
  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    const blurTextInput = () => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement && el.type !== "range" && el.type !== "checkbox" && el.type !== "radio") el.blur();
      else if (el instanceof HTMLTextAreaElement) el.blur();
    };
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = t ? { x: t.clientX, y: t.clientY } : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!start || !t) return;
      if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 14) { blurTextInput(); start = null; }
    };
    const onPointerDown = (e: PointerEvent) => { start = { x: e.clientX, y: e.clientY }; };
    const onPointerMove = (e: PointerEvent) => {
      if (!start || e.buttons === 0) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 14) { blurTextInput(); start = null; }
    };
    const onEnd = () => { start = null; };
    document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    document.addEventListener("touchmove", onTouchMove, { capture: true, passive: true });
    document.addEventListener("touchend", onEnd, { capture: true, passive: true });
    document.addEventListener("touchcancel", onEnd, { capture: true, passive: true });
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointermove", onPointerMove, true);
    document.addEventListener("pointerup", onEnd, true);
    document.addEventListener("pointercancel", onEnd, true);
    document.addEventListener("wheel", blurTextInput, { capture: true, passive: true });
    return () => {
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("touchend", onEnd, true);
      document.removeEventListener("touchcancel", onEnd, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove, true);
      document.removeEventListener("pointerup", onEnd, true);
      document.removeEventListener("pointercancel", onEnd, true);
      document.removeEventListener("wheel", blurTextInput, true);
    };
  }, []);
}

/** 点开才输入的输入框：默认是不可编辑的占位按钮，滑动划过不聚焦、不弹键盘；
 *  明确轻点一下才变输入框并聚焦弹键盘，失焦后收回成按钮（已填内容保留显示）。 */
function TapInput({ value, onChange, ariaLabel, placeholder, maxLength, className }: {
  value: string; onChange: (s: string) => void;
  ariaLabel: string; placeholder: string; maxLength?: number; className: string;
}) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const guard = useTapGuard();
  if (!editing) {
    return (
      <button type="button" aria-label={ariaLabel}
        onPointerDown={guard.onPointerDown} onPointerMove={guard.onPointerMove}
        onPointerCancel={guard.onPointerCancel} onPointerUp={guard.onPointerUp}
        onClick={() => {
          if (!guard.isTap()) return;
          // flushSync 在点按手势内同步渲染出输入框再聚焦，手机键盘才会跟着弹出来
          flushSync(() => setEditing(true));
          const el = inputRef.current;
          if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch { /* 忽略 */ } }
        }}
        className={`${className} truncate text-left ${value ? "" : "text-[var(--dim)]"}`}>
        {value || placeholder}
      </button>
    );
  }
  return (
    <input ref={inputRef} aria-label={ariaLabel} value={value} maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      autoComplete="off" enterKeyHint="done"
      onBlur={() => setEditing(false)}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      className={className} />
  );
}
/** 游戏内文字统一朴素化：深色字 + 白底小标签，一行 HUD，不用花哨表情包围宝宝。
 *  方屏只有约 290–320px 宽，手机字体放大后文字还会变宽：HUD 标签可收缩截断，
 *  领取按钮 shrink-0 永远完整露出，绝不被挤出屏外。 */
const gameChip = "min-w-0 truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-2 py-1 text-[11.5px] font-black leading-tight text-[#43303e] shadow-sm";
const gameClaimBtn = "min-h-[32px] shrink-0 whitespace-nowrap rounded-full bg-[var(--accent)] px-2.5 py-1.5 text-[11.5px] font-black leading-tight text-white shadow-sm active:scale-95 transition";
const gameFeedback = "absolute left-1/2 top-1.5 z-10 max-w-[92%] -translate-x-1/2 truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-2.5 py-1 text-[12px] font-black leading-tight text-[#43303e] shadow-sm";
const REACTION_ANIM: Record<ReactionKind, string> = {
  eat: "anim-eat-nod", bath: "anim-shake-water", clean: "anim-dodge", sleep: "", wake: "anim-stretch",
  medicine: "anim-head-tilt", petting: "anim-petting-nuzzle", chat: "anim-chat-nod", play: "anim-happy-hop",
  dress: "anim-spin-once", buy: "anim-happy-hop", room: "anim-bond-laugh", friend: "anim-bond-wave",
  photo: "anim-bond-laugh", parade: "anim-happy-hop", fashion: "anim-spin-once", walk: "anim-happy-hop",
  delivery: "anim-eat-nod", greet: "anim-bond-wave", celebrate: "anim-bond-laugh", hatch: "anim-happy-hop",
};
/** 表情叠加层：原图是整张贴图，眼皮/红晕画在脸上方，眨眼闭眼一眼看得出。 */
type EyeMode = "none" | "blink" | "happy" | "triple";
function FaceOverlay({ eyes, blush = false }: { eyes: EyeMode; blush?: boolean }) {
  if (eyes === "none" && !blush) return null;
  const arc = eyes === "happy" ? ["M14,42 Q25,30 36,42", "M64,42 Q75,30 86,42"] : ["M14,38 Q25,48 36,38", "M64,38 Q75,48 86,38"];
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-[3] block">
      {blush && (<>
        <span className="anim-blush absolute block rounded-full" style={{ left: "4%", top: "50%", width: "24%", height: "11%", background: "radial-gradient(ellipse at center, rgba(255,110,160,.85), rgba(255,110,160,0) 70%)" }} />
        <span className="anim-blush absolute block rounded-full" style={{ right: "4%", top: "50%", width: "24%", height: "11%", background: "radial-gradient(ellipse at center, rgba(255,110,160,.85), rgba(255,110,160,0) 70%)" }} />
      </>)}
      {eyes !== "none" && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`absolute inset-0 h-full w-full ${eyes === "triple" ? "anim-eyelid-triple" : ""}`}>
          <ellipse cx="25" cy="40" rx="13" ry="9" fill="#ffffff" opacity="0.5" />
          <ellipse cx="75" cy="40" rx="13" ry="9" fill="#ffffff" opacity="0.5" />
          {arc.map((d) => <path key={d} d={d} fill="none" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" opacity="0.85" />)}
          {arc.map((d) => <path key={`${d}f`} d={d} fill="none" stroke="#43303e" strokeWidth="4.6" strokeLinecap="round" />)}
        </svg>
      )}
    </span>
  );
}

/** 操作完成后崽崽在蛋机屏幕里的反应道具层：食物一口口吃掉、爱心、泡泡、扫帚、Zzz、飘字等。 */
function ReactionOverlay({ reaction }: { reaction: Reaction }) {
  const k = reaction.kind;
  const hearts = ["💖", "💗", "💖"];
  return (
    <div key={reaction.key} className="pointer-events-none absolute inset-0 z-[15]" aria-hidden>
      {k === "photo" && <div className="anim-flash absolute inset-0 bg-white" />}
      {k === "hatch" && (
        <div className="absolute inset-0 grid place-items-center bg-white/35">
          <div className="relative text-center">
            <span className="anim-hatch-crack block text-[92px] leading-none drop-shadow-xl">🥚</span>
            {["✨", "⭐", "💖", "✨"].map((s, i) => (
              <span key={i} className="absolute text-2xl" style={{ left: `${i * 30 - 14}%`, top: i % 2 ? -16 : 64, animation: `sparkle-pop 1s ${i * 0.18}s ease-out infinite` }}>{s}</span>
            ))}
          </div>
        </div>
      )}
      {(k === "eat" || k === "delivery") && (
        <div className="absolute bottom-9 left-1/2 z-[16] -translate-x-1/2">
          {reaction.itemId
            ? <img src={spr(reaction.itemId)} alt="" className="anim-eat-bites h-[74px] w-[74px] object-contain drop-shadow-lg" />
            : <span className="anim-eat-bites block text-[64px] leading-none drop-shadow-lg">{reaction.emoji ?? "🍙"}</span>}
        </div>
      )}
      {k === "buy" && reaction.itemId && (
        <img src={spr(reaction.itemId)} alt="" className="anim-toy-bounce absolute bottom-24 left-[16%] z-[16] h-16 w-16 object-contain drop-shadow-lg" />
      )}
      {k === "play" && (
        reaction.itemId
          ? <img src={spr(reaction.itemId)} alt="" className="anim-toy-bounce absolute bottom-16 right-[12%] z-[16] h-[72px] w-[72px] object-contain drop-shadow-lg" />
          : <span className="anim-toy-bounce absolute bottom-20 right-[14%] z-[16] text-6xl drop-shadow-lg">{reaction.emoji ?? "🎈"}</span>
      )}
      {k === "bath" && (
        <>
          {["🫧", "🫧", "🫧", "🫧", "🫧"].map((b, i) => (
            <span key={i} className="absolute bottom-16 text-2xl" style={{ left: `${22 + i * 13}%`, animation: `bubble-rise ${1.4 + i * 0.25}s ease-in infinite` }}>{b}</span>
          ))}
          <span className="absolute bottom-32 left-[18%] text-xl">💦</span>
          <span className="absolute bottom-32 right-[18%] text-xl">💦</span>
        </>
      )}
      {k === "clean" && (
        <>
          <span className="anim-sweep absolute bottom-5 left-1/2 z-[16] text-6xl drop-shadow">🧹</span>
          {["✨", "✨", "✨"].map((s, i) => (
            <span key={i} className="anim-float-up absolute bottom-14 text-xl" style={{ left: `${28 + i * 20}%`, animationDelay: `${i * 0.35}s` }}>{s}</span>
          ))}
        </>
      )}
      {k === "sleep" && ["💤", "💤", "🌙"].map((s, i) => (
        <span key={i} className="anim-zzz absolute bottom-36 left-[56%] text-2xl" style={{ animationDelay: `${i * 0.7}s` }}>{s}</span>
      ))}
      {k === "wake" && <span className="anim-float-up absolute bottom-36 left-[58%] text-3xl">☀️</span>}
      {k === "medicine" && <span className="anim-pill-in absolute bottom-32 left-1/2 z-[16] text-5xl drop-shadow">💊</span>}
      {k === "chat" && ["🎵", "💬", "🎵"].map((s, i) => (
        <span key={i} className="anim-float-up absolute bottom-32 text-xl" style={{ left: `${30 + i * 18}%`, animationDelay: `${i * 0.4}s` }}>{s}</span>
      ))}
      {k === "walk" && ["🌷", "🌼", "🌸"].map((s, i) => (
        <span key={i} className="anim-float-up absolute bottom-12 text-2xl" style={{ left: `${24 + i * 22}%`, animationDelay: `${i * 0.35}s` }}>{s}</span>
      ))}
      {k === "celebrate" && ["🎉", "⭐", "💖", "✨", "🎊"].map((s, i) => (
        <span key={i} className="anim-confetti absolute top-8 text-2xl" style={{ left: `${12 + i * 18}%`, animationDelay: `${i * 0.22}s` }}>{s}</span>
      ))}
      {(k === "dress" || k === "fashion" || k === "room") && ["✨", "💖", "✨", "⭐"].map((s, i) => (
        <span key={i} className="anim-float-up absolute bottom-28 text-2xl" style={{ left: `${20 + i * 19}%`, animationDelay: `${i * 0.3}s` }}>{s}</span>
      ))}
      {["eat", "petting", "friend", "photo", "greet", "delivery", "play"].includes(k) && hearts.map((s, i) => (
        <span key={i} className="anim-float-up absolute bottom-32 text-[22px]" style={{ left: `${34 + i * 15}%`, animationDelay: `${0.25 + i * 0.45}s` }}>{s}</span>
      ))}
      {reaction.floatText && (
        <span className="anim-float-text absolute right-2.5 top-16 z-[17] whitespace-nowrap rounded-full border border-black/5 bg-white px-2.5 py-1 text-[13px] font-black text-[#43303e] shadow-sm">
          {reaction.floatText}
        </span>
      )}
    </div>
  );
}

export function App() {
  const query = useQuery({ queryKey: ["game"], queryFn: () => api.getState({}) });
  const save = useMutation({ mutationFn: (data: string) => api.saveState({ data }), onError: () => {} });
  const [g, setG] = useState<Game | null>(null);
  const [scene, setScene] = useState<Scene>("home");
  const [sheet, setSheet] = useState<Tab | "hatch" | null>(null);
  const [sheetShown, setSheetShown] = useState(false);
  const [sheetDrag, setSheetDrag] = useState(0);
  const [guideFrom, setGuideFrom] = useState<Tab | null>(null);
  const sheetTimer = useRef(0);
  const sheetScrollRef = useRef<HTMLDivElement | null>(null);
  const sheetDragStart = useRef<number | null>(null);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const reactionTimer = useRef(0);
  const [activeGame, setActiveGame] = useState<ParkGame>("none");
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [bubble, setBubble] = useState("你好呀！");
  const [jumpKey, setJumpKey] = useState(0);
  const [blink, setBlink] = useState(false);
  const [evo, setEvo] = useState<string | null>(null);
  const [friend, setFriend] = useState<string | null>(null);
  const [previewTrack, setPreviewTrack] = useState<TrackId | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [hatchName, setHatchName] = useState("");
  const [hatchGender, setHatchGender] = useState<GenderChoice>("random");
  const [bagHint, setBagHint] = useState(false);
  const bagHintTimer = useRef(0);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(0);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!query.data || loadedRef.current) return;
    loadedRef.current = true;
    let game = defaultGame();
    if (query.data.data) {
      try {
        const parsed = JSON.parse(query.data.data) as Game;
        // 音量默认调大（volVersion 2）：旧存档的音量一次性迁到新默认，
        // 只动音乐/音效音量，宠物与游戏进度原样保留；之后她自己调的音量不再被覆盖
        const audio: AudioPrefs = parsed.audio?.volVersion === DEFAULT_AUDIO.volVersion
          ? { ...DEFAULT_AUDIO, ...parsed.audio }
          : {
              ...DEFAULT_AUDIO, ...(parsed.audio ?? {}),
              musicVol: DEFAULT_AUDIO.musicVol, sfxVol: DEFAULT_AUDIO.sfxVol,
              volVersion: DEFAULT_AUDIO.volVersion,
            };
        // 旧存档（无 resetVersion）首次打开自动重置为全新开局，只保留音乐/音效偏好
        game = parsed.resetVersion === RESET_VERSION
          ? { ...defaultGame(), ...parsed, audio }
          : { ...defaultGame(), audio };
      } catch { game = defaultGame(); }
    }
    const hours = Math.min(12, (Date.now() - game.lastSeen) / 3600000);
    if (hours > 0.05) {
      for (const p of game.pets) {
        p.stats.hunger = clamp(p.stats.hunger - hours * 4);
        p.stats.happy = clamp(p.stats.happy - hours * 3);
        p.stats.clean = clamp(p.stats.clean - hours * 3);
        p.stats.energy = clamp(p.stats.energy + (p.sleeping ? hours * 10 : -hours * 2));
        if (hours > 6 && p.stage > 0 && p.stage < 3) p.careMiss += 1;
        if (p.stats.clean < 35) p.poop = true;
      }
      if (game.pets.length) game.diary = [{ t: Date.now(), text: "你回来啦，它一直在等你。" }, ...game.diary].slice(0, 80);
    }
    game.lastSeen = Date.now();
    setG(game);
    const active = game.pets.find((p) => p.id === game.activeId);
    if (active?.sleeping) setScene("bedroom");
    const h = new Date().getHours();
    setBubble(h < 6 ? "夜深了，陪我一会儿就好" : h < 11 ? "早上好！吃早餐了吗" : h < 14 ? "中午好，想吃点什么" : h < 18 ? "下午好，去散步吧" : h < 22 ? "晚上好，今天辛苦啦" : "有点困了，想听晚安");
  }, [query.data]);

  useEffect(() => {
    if (!g || !loadedRef.current) return;
    const t = setTimeout(() => save.mutate(JSON.stringify({ ...g, lastSeen: Date.now() })), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g]);

  useEffect(() => {
    let alive = true; let timer = 0;
    const loop = () => {
      timer = window.setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        setTimeout(() => setBlink(false), 210);
        if (Math.random() < 0.3) { setTimeout(() => setBlink(true), 380); setTimeout(() => setBlink(false), 590); }
        loop();
      }, 2800 + Math.random() * 3000);
    };
    loop();
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setG((prev) => {
        if (!prev) return prev;
        const next = structuredClone(prev);
        const p = next.pets.find((x) => x.id === next.activeId);
        if (p && !p.sleeping) {
          p.stats.hunger = clamp(p.stats.hunger - 1); p.stats.clean = clamp(p.stats.clean - 1);
          if (p.stats.clean < 25) p.poop = true;
          if (p.stats.clean < 15 && Math.random() < 0.3) p.sick = true;
          if (p.stats.hunger < 10) p.stats.health = clamp(p.stats.health - 1);
        }
        if (p?.sleeping) p.stats.energy = clamp(p.stats.energy + 3);
        return next;
      });
    }, 60000);
    return () => clearInterval(t);
  }, []);

  const pet = g?.pets.find((p) => p.id === g.activeId) ?? null;
  const shell = SHELLS.find((s) => s.id === g?.shell) ?? SHELLS[0]!;
  const effScene: Scene = pet?.sleeping ? "bedroom" : scene;
  const audioPrefs: AudioPrefs = g?.audio ?? DEFAULT_AUDIO;
  // 自动模式按场景选曲：洗澡泡泡 / 卧室摇篮 / 乐园嘉年华 / 室外轻快 / 家里 lofi
  const sceneTrack: TrackId = effScene === "bath" ? "bath"
    : effScene === "bedroom" ? "lullaby"
    : effScene === "park" || effScene === "runway" || effScene === "studio" ? "carnival"
    : effScene === "garden" || effScene === "street" ? "outdoor"
    : "lofi";
  const effectiveTrack: TrackId = previewTrack ?? (audioPrefs.mode === "auto" ? sceneTrack : audioPrefs.track);

  useEffect(() => { audioEngine.setPrefs(audioPrefs); }, [audioPrefs]);
  useEffect(() => { audioEngine.setTrack(effectiveTrack); }, [effectiveTrack]);

  useScrollBlurInput();

  // 手机浏览器需首次点按才出声：任意点按解锁音频，按钮另有轻点声
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const ready = audioEngine.unlock();
      setAudioReady(ready);
      const el = e.target as HTMLElement | null;
      const btn = el?.closest?.("button");
      if (btn && !(btn as HTMLButtonElement).disabled) playSfx("tap");
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, []);

  function diary(next: Game, text: string) { next.diary = [{ t: Date.now(), text }, ...next.diary].slice(0, 80); }
  function openSheet(t: Tab | "hatch") {
    if (t !== "music") setPreviewTrack(null);
    window.clearTimeout(sheetTimer.current);
    setSheet(t); setSheetDrag(0);
    if (sheetScrollRef.current) sheetScrollRef.current.scrollTop = 0;
    window.setTimeout(() => { if (sheetScrollRef.current) sheetScrollRef.current.scrollTop = 0; }, 60);
    window.setTimeout(() => { if (sheetScrollRef.current) sheetScrollRef.current.scrollTop = 0; }, 360);
    requestAnimationFrame(() => requestAnimationFrame(() => setSheetShown(true)));
  }
  function closeSheet() {
    setPreviewTrack(null);
    setSheetShown(false); setSheetDrag(0);
    window.clearTimeout(sheetTimer.current);
    sheetTimer.current = window.setTimeout(() => setSheet(null), 320);
  }
  function playReaction(kind: ReactionKind, opts?: { itemId?: string; emoji?: string; floatText?: string; sfx?: SfxKind }) {
    playSfx(opts?.sfx ?? (kind === "eat" && opts?.emoji === "🥛" ? "drink" : REACTION_SFX[kind]));
    window.clearTimeout(reactionTimer.current);
    setReaction({ kind, itemId: opts?.itemId, emoji: opts?.emoji, floatText: opts?.floatText, key: Date.now() });
    reactionTimer.current = window.setTimeout(() => setReaction(null), kind === "hatch" ? 3400 : 3000);
  }
  function showNotice(text: string) {
    setNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 3600);
  }
  const mutate: Mutate = (fn, say, toScene, opts) => {
    if (!g || !pet) return;
    const next = structuredClone(g);
    const p = next.pets.find((x) => x.id === next.activeId)!;
    fn(next, p);
    let evolved = false;
    if (!opts?.noEvolve && p.stage < 3 && p.xp >= STAGE_XP[p.stage]!) {
      evolved = true;
      const to = nextForm(p);
      p.formId = to; p.stage += 1;
      if (!next.unlocked.includes(to)) next.unlocked.push(to);
      diary(next, `${p.name} 长大啦，进化成了 ${formById(to).name} ${formById(to).cn}（还是同一个${p.name}，不是新宝宝）。`);
      setEvo(to);
    }
    setG(next);
    if (say) setBubble(say);
    if (toScene) setScene(toScene);
    setJumpKey((k) => k + 1);
    // 操作完成：弹窗降下去，视线回到蛋里的崽崽，它当场做反应
    if (!opts?.keepSheet) closeSheet();
    if (opts?.reaction) playReaction(opts.reaction, opts);
    if (evolved) window.setTimeout(() => playSfx("evolve"), 520);
  };
  function gain(p: Pet, xp: number) { p.xp += xp; }
  function hatch() {
    if (!g) return;
    const name = hatchName.trim() || defaultPetName(g);
    const p = newPet(name, (g.pets.reduce((m, x) => Math.max(m, x.gen), 0) || 0) + (g.pets.length ? 0 : 1), hatchGender);
    const next = structuredClone(g);
    next.pets.push(p); next.activeId = p.id;
    if (!next.unlocked.includes(p.formId)) next.unlocked.push(p.formId);
    diary(next, `蛋蛋孵化啦，第一次见到 ${name}，是${p.gender === "F" ? "女孩子" : "男孩子"} ${formById(p.formId).name}！`);
    setG(next); setHatchName(""); setScene("home"); setFriend(null);
    closeSheet();
    setBubble(`新宝宝来啦！我是${name}，请多关照！`); setJumpKey((k) => k + 1);
    playReaction("hatch");
  }
  function startGame(game: ParkGame) {
    playSfx(game === "race" ? "whistle" : "gameStart");
    closeSheet();
    setSettlement(null);
    setScene(game === "bubble" ? "bath" : "park");
    setActiveGame(game);
    setBubble("");
  }
  function finishGame(s: Settlement) {
    playSfx("celebrate");
    setActiveGame("none");
    setSettlement(s);
  }
  function claimSettlement() {
    if (!settlement) return;
    const s = settlement;
    setSettlement(null);
    mutate((n, p) => {
      n.coins += s.coins; p.games += 1; if (s.arcade) p.arcade += 1;
      if (s.bond) p.stats.bond = clamp(p.stats.bond + s.bond);
      if (s.affinityFriend) n.affinity[s.affinityFriend] = Math.min(100, (n.affinity[s.affinityFriend] ?? 0) + 10);
      p.stats.happy = clamp(p.stats.happy + 12); gain(p, s.xp);
      diary(n, `在乐园玩了小游戏，得到 ${s.coins} 金币。`);
    }, s.say, "park", { reaction: "celebrate", sfx: "coins", floatText: `+${s.coins} 金币` });
  }
  function setAudioPrefs(prefs: AudioPrefs) {
    if (!g) return;
    setG({ ...g, audio: prefs });
  }
  function resetGame() {
    // 重置为全新开局：无宠物、金币/背包/图鉴/日志/装扮恢复初始，只保留音乐/音效偏好
    setG({ ...defaultGame(), audio: audioPrefs });
    setScene("home"); setFriend(null); setActiveGame("none"); setSettlement(null);
    setEvo(null); setReaction(null); setBagHint(false); setHatchName("");
    setBubble("你好呀！");
    closeSheet();
    showNotice("已重置，孵一颗新蛋吧 🥚");
  }
  const mood = pet ? moodOf(pet) : null;
  const petEyes: EyeMode = pet?.sleeping || (reaction && ["petting", "eat", "delivery", "bath", "celebrate", "photo", "sleep"].includes(reaction.kind))
    ? "happy"
    : blink && (!reaction || ["chat", "greet", "friend"].includes(reaction.kind)) ? "blink" : "none";
  const petBlush = !!reaction && ["petting", "celebrate", "eat", "delivery", "photo", "friend", "greet", "play"].includes(reaction.kind);
  const keyColor = g?.keyColor ?? "#c2185b";
  const stickerSet = STICKER_SETS.find((x) => x.id === (g?.stickerSet ?? "buddy")) ?? STICKER_SETS[0]!;
  const paradeOffset = new Date().getDate() % FRIENDS.length;
  const paradeFriends = Array.from({ length: 6 }, (_, i) => FRIENDS[(paradeOffset + i) % FRIENDS.length]!);
  const studioFriends = Array.from({ length: 3 }, (_, i) => FRIENDS[(paradeOffset + i * 3) % FRIENDS.length]!);
  const collected = useMemo(() => (g ? DEX_ENTRIES.filter((e) => g.unlocked.includes(e.form.id)).length : 0), [g]);
  const progress = Math.round((collected / DEX_ENTRIES.length) * 100);

  if (!g) return <div className="min-h-screen grid place-items-center" style={{ background: "#e4f6ec" }}>正在打开蛋机…</div>;

  const statusText = !pet ? "孵一颗三丽鸥蛋吧"
    : pet.sleeping ? "睡觉中"
    : pet.sick ? "有点不舒服"
    : pet.poop ? "地上有便便"
    : pet.stats.hunger < 40 ? "肚子饿啦"
    : pet.stats.clean < 40 ? "身上有点脏"
    : pet.stats.energy < 30 ? "有点困了"
    : "状态很好";

  return (
    <div className="min-h-screen overflow-x-clip" style={{
      backgroundColor: "#e4f6ec",
      backgroundImage: "radial-gradient(rgba(242,82,139,.14) 2.2px, transparent 2.3px)",
      backgroundSize: "26px 26px",
    }}>
      <SafeAreaTopScrim backgroundColor="#e4f6ec" />
      <main className="mx-auto w-full max-w-md px-2 pb-3 pt-1.5 text-[var(--text)]">
        {/* top bar: coins / stars / park / status / music */}
        <div className="flex items-center gap-2 py-0.5">
          <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[13px] font-black whitespace-nowrap shadow-sm">🪙 {g.coins}</span>
          <span className="rounded-full border border-violet-300 bg-violet-100 px-2.5 py-0.5 text-[13px] font-black whitespace-nowrap shadow-sm">⭐ {pet ? pet.xp : 0}</span>
          <span className="flex-1" />
          <button type="button" aria-label="打开音乐设置" onClick={() => openSheet("music")}
            className="flex h-8 max-w-[156px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-2.5 text-[12.5px] font-black shadow-sm active:scale-95 transition">
            <span aria-hidden>{!audioPrefs.musicOn ? "🔇" : audioReady ? "🎵" : "▶️"}</span>
            <span className="truncate">{!audioPrefs.musicOn ? "音乐已关" : audioReady ? trackById(effectiveTrack).name : "点一下播音乐"}</span>
          </button>
        </div>

        {/* egg machine */}
        <section aria-label="蛋形机器" className="relative mx-auto mt-2 w-[min(92vw,368px)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[205px]">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 344 205" preserveAspectRatio="none" aria-hidden>
              <path d="M 215 16 C 285 20 340 52 340 108 L 339 148" fill="none" stroke="#a67c3f" strokeWidth="4.5"
                strokeLinecap="round" strokeDasharray="0.1 8" vectorEffect="non-scaling-stroke" />
              <path d="M 215 16 C 285 20 340 52 340 108 L 339 148" fill="none" stroke="#e8c87e" strokeWidth="2"
                strokeLinecap="round" strokeDasharray="0.1 8" strokeDashoffset="1" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="absolute left-[60%] top-[7px] block h-4 w-2.5 -translate-x-1/2 rounded-b-full shadow-sm"
              style={{ background: `linear-gradient(180deg, ${shell.a}, ${shell.b})` }} aria-hidden />
            <span className="absolute left-[60%] top-[1px] block h-4 w-4 -translate-x-1/2 rounded-full border-[3px] border-[#b08d57] bg-[#fff3d6] shadow" aria-hidden />
            <span className="absolute right-[2px] top-[146px] block h-3 w-3 rounded-full border-2 border-[#b08d57] bg-[#fff3d6] shadow-sm" aria-hidden />
            <img src={spr(`charm-${g.charm}`) || spr(g.charm)} alt="链条挂件"
              className="anim-floaty absolute -right-4 top-[150px] h-11 w-11 object-contain drop-shadow-md"
              style={{ transformOrigin: "50% 0%" }} />
          </div>
          <span aria-hidden className="absolute -left-2 top-[30%] z-0 text-base">🐾</span>
          <span aria-hidden className="absolute -right-2 top-[24%] z-0 text-base">🍓</span>
          <div className="relative px-4 pb-3.5 pt-7 shadow-[0_24px_45px_rgba(190,80,130,.32),inset_0_-18px_30px_rgba(0,0,0,.12),inset_0_14px_24px_rgba(255,255,255,.55)]"
            style={{ background: `linear-gradient(150deg, ${shell.a} 0%, ${shell.b} 72%)`, borderRadius: "50% 50% 50% 50% / 58% 58% 42% 42%" }}>
            <div className="pointer-events-none absolute left-5 top-6 h-20 w-9 rotate-[24deg] rounded-full bg-white/45 blur-md" aria-hidden />
            {g.deco !== "none" && (
              <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
                {["5% 8%", "91% 9%", "1.5% 58%", "94% 60%", "13% 91%", "83% 91%"].map((pos, i) => {
                  const [l, t] = pos.split(" ");
                  return <span key={i} className="absolute text-sm drop-shadow" style={{ left: l, top: t }}>
                    {g.deco === "pearl" ? "🤍" : g.deco === "star" ? "⭐" : g.deco === "heart" ? "💖" : g.deco === "flower" ? "🌸" : g.deco === "bow" ? "🎀" : "💎"}
                  </span>;
                })}
              </div>
            )}
            {stickerSet.items.map((id, i) => (
              <img key={id + i} src={spr(`sticker-${id}`)} alt="" aria-hidden
                className={`absolute z-10 h-8 w-8 object-contain drop-shadow ${i === 0 ? "-left-2.5 top-[37%] -rotate-12" : i === 1 ? "-right-2.5 top-[37%] rotate-12" : i === 2 ? "bottom-[16%] -left-2 rotate-6" : "bottom-[16%] -right-2 -rotate-6"}`} />
            ))}
            <p aria-hidden className="relative z-[5] text-center text-[10px] font-black leading-tight tracking-[0.3em]"
              style={{ color: keyColor, textShadow: "0 1px 2px rgba(0,0,0,.15)" }}>TAMAGOTCHI</p>
            <p aria-hidden className="relative z-[5] mb-1 text-center text-[8px] leading-none" style={{ color: keyColor }}>● ● ●</p>

            {/* screen */}
            <div className="relative z-[5] mx-auto aspect-square w-full overflow-hidden rounded-[20px] border-[5px] border-white/85 shadow-[inset_0_0_0_2px_rgba(0,0,0,.06),0_6px_16px_rgba(0,0,0,.18)]"
              style={{ background: effScene === "home" && g.room ? undefined : SCENE_BG[effScene] }}>
              {effScene === "home" && g.room && <img src={spr(g.room)} alt="" className="absolute inset-0 h-full w-full object-cover" />}
              <SceneDecor scene={effScene} />
              <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-1 bg-[#c2185b]/85 px-2.5 py-1 text-[11px] font-black text-white whitespace-nowrap">
                <span className="min-w-0 truncate">{pet ? `${pet.name} · ${(STAGE_NAME[pet.stage] ?? "").replace("期", "")} · 第${dayOf(pet)}天` : "等待孵化"}</span>
                <span className="shrink-0">{pet && mood ? mood.label : SCENE_NAME[effScene]}</span>
              </div>
              {bubble && activeGame === "none" && !settlement && (
                <div className="absolute left-1/2 top-8 z-20 w-max max-w-[88%] -translate-x-1/2 rounded-2xl bg-white/95 px-2.5 py-1 text-center text-[11.5px] font-bold leading-tight shadow">
                  {bubble}
                </div>
              )}
              {effScene === "home" && g.furniture.slice(0, 2).map((f, i) => (
                <img key={f} src={spr(f)} alt="" className="absolute bottom-3 z-[6] h-14 w-14 object-contain" style={{ [i === 0 ? "left" : "right"]: 6 } as React.CSSProperties} />
              ))}
              {effScene === "studio" && (
                <div className="absolute bottom-4 left-2 right-2 z-[6] flex items-end justify-between" aria-hidden>
                  {studioFriends.map((f) => <img key={f.id} src={spr(f.id)} alt="" className="h-14 w-14 object-contain drop-shadow" />)}
                </div>
              )}
              {pet?.poop && <span className="absolute bottom-4 right-5 z-[7] text-2xl" aria-label="便便">💩</span>}
              {effScene === "bath" && pet && (
                <div className="pointer-events-none absolute inset-x-0 bottom-6 z-[8] flex justify-center gap-2 text-xl" aria-hidden>
                  {["🫧", "🫧", "🫧", "🫧"].map((b, i) => <span key={i} style={{ animation: `bubble-rise ${1.6 + i * 0.3}s ease-in infinite` }}>{b}</span>)}
                </div>
              )}
              {effScene === "street" && (
                <div className="absolute bottom-5 left-2 right-2 z-[6] flex items-end justify-between" aria-hidden>
                  {paradeFriends.map((f, i) => (
                    <img key={f.id} src={spr(f.id)} alt={f.name} className="h-10 w-10 object-contain" style={{ animation: `parade-walk ${1 + i * 0.15}s ease-in-out infinite` }} />
                  ))}
                </div>
              )}
              <div className="absolute inset-x-0 bottom-7 z-[9] flex items-end justify-center">
                {!pet ? (
                  <button type="button" aria-label="孵化蛋" onClick={() => openSheet("hatch")}
                    className="anim-wiggle grid h-28 w-24 place-items-center text-7xl drop-shadow-lg">🥚</button>
                ) : (
                  <div className="relative flex items-end justify-center">
                    {friend && activeGame === "none" && <img src={spr(friend)} alt="来访的朋友" className="anim-idle-breathe mb-1 mr-1 h-20 w-20 object-contain drop-shadow" />}
                    <button type="button" aria-label={`摸摸${pet.name}`} className="relative"
                      onClick={() => { if (activeGame !== "none") return; mutate((n, p) => { n.coins += 1; p.stats.bond = clamp(p.stats.bond + 3); p.stats.happy = clamp(p.stats.happy + 4); gain(p, 2); }, "嘿嘿，好舒服～", undefined, { reaction: "petting", floatText: "亲密 +3" }); }}>
                      <span key={reaction ? `r${reaction.key}` : jumpKey}
                        className={`${reaction ? REACTION_ANIM[reaction.kind] : jumpKey ? "anim-jump" : ""} relative z-[2] block`}>
                        <span className={`${pet.sleeping ? "anim-sleep-breathe" : "anim-idle-breathe"} relative block`}>
                          {pet.equipped && ["acc-bow-back", "acc-unicorn-back"].includes(pet.equipped) && (
                            <img src={spr(pet.equipped)} alt="" className="absolute -top-4 left-1/2 z-0 h-24 w-24 -translate-x-1/2 object-contain opacity-95" />
                          )}
                          <span className="relative z-[2] block">
                            <img src={spr(pet.formId)} alt={`${formById(pet.formId).name} ${formById(pet.formId).cn}`}
                              className="object-contain drop-shadow-lg"
                              style={{
                                height: pet.stage === 0 ? 110 : pet.stage === 1 ? 132 : 154, width: "auto", maxWidth: 190,
                                filter: `${pet.tint ? `hue-rotate(${pet.tint}deg) ` : ""}${pet.sick ? "saturate(.55)" : ""}` || undefined,
                              }} />
                            <FaceOverlay eyes={petEyes} blush={petBlush} />
                          </span>
                          {pet.equipped && !["acc-bow-back", "acc-unicorn-back"].includes(pet.equipped) && (
                            <img src={spr(pet.equipped)} alt="装扮" className="absolute -top-5 left-1/2 z-[3] h-14 w-14 -translate-x-1/2 object-contain drop-shadow" />
                          )}
                          {pet.magicAcc && (
                            <img src={spr(pet.magicAcc)} alt="魔饮小发饰" className="absolute -top-6 right-0 z-[3] h-11 w-11 rotate-12 object-contain drop-shadow" />
                          )}
                        </span>
                      </span>
                      {pet.sleeping && activeGame === "none" && ["💤", "💤"].map((z, i) => (
                        <span key={i} aria-hidden className="anim-zzz absolute -top-2 left-[62%] z-[4] text-xl" style={{ animationDelay: `${i * 1.3}s` }}>{z}</span>
                      ))}
                      {mood && activeGame === "none" && (
                        <>
                          <span aria-label={`状态表情：${mood.label}`}
                            className="absolute -right-8 -top-7 z-[4] grid h-10 w-10 place-items-center rounded-full bg-white/95 text-[22px] shadow">
                            {mood.face}
                          </span>
                          <span aria-hidden className="absolute -left-7 -top-3 z-[4] text-lg drop-shadow">{mood.extra}</span>
                          {mood.id === "dirty" && <span aria-hidden className="absolute bottom-4 left-2 z-[4] text-sm">🟤</span>}
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
              {reaction && activeGame === "none" && <ReactionOverlay reaction={reaction} />}
              {pet && activeGame === "bubble" && (
                <BubbleGame pet={pet} onSfx={playSfx} done={(n) => finishGame({ coins: 30 + n * 5, xp: 8, say: "泡泡戳完啦，好开心！" })} />
              )}
              {pet && activeGame === "star" && (
                <StarGame pet={pet} onSfx={playSfx} done={(n) => finishGame({ coins: 30 + n * 8, xp: 8, say: "接到星星啦，好开心！" })} />
              )}
              {pet && activeGame === "arrow" && (
                <ArrowGame pet={pet} onSfx={playSfx} done={(n) => finishGame({ coins: 30 + n * 6, xp: 9, say: "跳得真棒！", arcade: n >= 6 })} />
              )}
              {pet && activeGame === "bond" && (
                <BondGame pet={pet} onSfx={playSfx} done={(n) => finishGame({
                  coins: 30 + n * 6, xp: 9, bond: 4 + n * 2,
                  say: n >= 6 ? "我们超有默契！" : "和你玩最开心啦",
                })} />
              )}
              {pet && activeGame === "race" && friend && (
                <RaceGame pet={pet} onSfx={playSfx} friendId={friend} friendName={FRIENDS.find((f) => f.id === friend)?.name ?? ""}
                  done={() => finishGame({ coins: 40, xp: 7, say: "竞技结束，好开心！", affinityFriend: friend })} />
              )}
              {settlement && pet && (
                <div className="absolute inset-0 z-30 grid place-items-center bg-black/25 p-3" role="dialog" aria-modal="true" aria-label="游戏结算">
                  <div className="w-full max-w-[200px] rounded-[24px] border border-[var(--border)] bg-white p-3.5 text-center shadow-xl">
                    <p className="whitespace-nowrap text-base font-black text-[#43303e]">得到 {settlement.coins} 金币</p>
                    {settlement.bond ? <p className="mt-0.5 whitespace-nowrap text-sm font-black text-[#43303e]">亲密度 +{settlement.bond}</p> : null}
                    <p className="mt-0.5 text-xs font-bold leading-snug text-[var(--dim)]">{settlement.say}</p>
                    <button type="button" onClick={claimSettlement}
                      className="mt-2.5 w-full whitespace-nowrap rounded-full bg-[var(--accent)] py-2 text-[14px] font-black text-white shadow active:scale-95 transition">
                      领取 {settlement.coins} 金币
                    </button>
                  </div>
                </div>
              )}
              {evo && (
                <div className="absolute inset-0 z-30 grid place-items-center bg-white/70 backdrop-blur-[1px]">
                  <div className="relative text-center">
                    <div className="absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-yellow-300" style={{ animation: "evo-ring 1.2s ease-out infinite" }} aria-hidden />
                    {["✨", "⭐", "✨", "💖"].map((s, i) => (
                      <span key={i} className="absolute text-2xl" style={{ left: `${i * 28 - 10}%`, top: i % 2 ? -18 : 70, animation: `sparkle-pop 1.1s ${i * 0.15}s ease-out infinite` }} aria-hidden>{s}</span>
                    ))}
                    <img src={spr(evo)} alt="" className="anim-jump mx-auto h-28 w-28 object-contain drop-shadow-xl" />
                    <p className="mt-1 px-3 text-sm font-black">还是同一个{pet?.name ?? "小宝贝"}，只是长大啦！</p>
                    <p className="px-3 text-xs font-bold text-[var(--dim)]">进化成 {formById(evo).name} {formById(evo).cn} · 图鉴已解锁</p>
                    <button type="button" onClick={() => setEvo(null)} className="mt-2 rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-bold text-white shadow">太棒啦</button>
                  </div>
                </div>
              )}
            </div>

            {/* three physical buttons with printed labels */}
            <div className="relative z-[5] mt-2 flex items-start justify-center gap-8">
              {[
                { glyph: "◀", label: "聊天", aria: "聊天键", fn: () => {
                    if (!pet) { setBubble("先孵化我吧，点下面孵化～"); openSheet("hatch"); return; }
                    if (activeGame !== "none") return;
                    mutate((n, p) => { n.coins += 1; p.stats.bond = clamp(p.stats.bond + 3); p.stats.happy = clamp(p.stats.happy + 5); gain(p, 3); },
                      CHAT_LINES[Math.floor(Math.random() * CHAT_LINES.length)], undefined, { reaction: "chat", floatText: "亲密 +3" });
                  } },
                { glyph: "●", label: "抚摸", aria: "抚摸键", fn: () => {
                    if (!pet) { setBubble("先孵化我吧，点下面孵化～"); openSheet("hatch"); return; }
                    if (activeGame !== "none") return;
                    mutate((n, p) => { n.coins += 1; p.stats.bond = clamp(p.stats.bond + 3); p.stats.happy = clamp(p.stats.happy + 4); gain(p, 2); }, "嘿嘿，好舒服～", undefined, { reaction: "petting", floatText: "亲密 +3" });
                  } },
                { glyph: "▶", label: "切换宠物", aria: "切换宠物键", fn: () => {
                    if (!pet) { setBubble("先孵化我吧，点下面孵化～"); openSheet("hatch"); return; }
                    if (activeGame !== "none") return;
                    if (g.pets.length <= 1) {
                      playSfx("denied");
                      setBubble("只有我一只哦，去「我的」孵新蛋吧");
                      openSheet("mine"); showNotice("只有一只，去「我的」孵新蛋");
                      return;
                    }
                    const idx = g.pets.findIndex((x) => x.id === g.activeId);
                    const nextPet = g.pets[(idx + 1) % g.pets.length]!;
                    const next = structuredClone(g);
                    next.activeId = nextPet.id;
                    diary(next, `切换到 ${nextPet.name} 身边。`);
                    setG(next); setFriend(null); setScene(nextPet.sleeping ? "bedroom" : "home");
                    setBubble(`我是${nextPet.name}，好想你！`); setJumpKey((k) => k + 1);
                    playReaction("greet");
                  } },
              ].map((b) => (
                <div key={b.label} className="flex w-14 flex-col items-center">
                  <button type="button" aria-label={b.aria} onClick={b.fn}
                    className="grid h-11 w-11 place-items-center rounded-full border border-white/50 text-base font-black text-white shadow-[0_5px_0_rgba(0,0,0,.18),inset_0_3px_6px_rgba(255,255,255,.65),inset_0_-4px_6px_rgba(0,0,0,.15)] active:translate-y-1 active:shadow-none"
                    style={{ background: `linear-gradient(150deg, ${shell.a}, ${shell.b})`, textShadow: "0 1px 2px rgba(0,0,0,.25)" }}>{b.glyph}</button>
                  <span aria-hidden className="mt-0.5 whitespace-nowrap text-[11px] font-black leading-none tracking-wide"
                    style={{ color: keyColor, textShadow: "0 1px 2px rgba(0,0,0,.18)" }}>{b.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* status bubble bar */}
        <div className="mx-auto mt-2.5 flex w-fit max-w-full items-center gap-2 rounded-full border border-[var(--border)] bg-white px-4 py-1.5 shadow-sm">
          <p className="text-center text-sm font-bold">{statusText}</p>
          {pet?.sleeping && (
            <button type="button" className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1 text-sm font-black text-white"
              onClick={() => mutate((n, p) => { p.sleeping = false; n.coins += 2; gain(p, 3); diary(n, `${p.name} 睡醒起床啦。`); }, "睡醒啦，伸个懒腰！", "home", { reaction: "wake", floatText: "精力恢复" })}>
              起床
            </button>
          )}
        </div>

        {bagHint && pet && (
          <button type="button" aria-label="打开背包" onClick={() => { setBagHint(false); openSheet("bag"); }}
            className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--accent)] px-5 py-2.5 font-black text-white shadow-[0_10px_24px_rgba(242,82,139,.45)] active:scale-95 transition">
            🎒 打开背包看看
          </button>
        )}
        {/* compact entry bar: every panel is a bottom sheet now */}
        {!pet ? (
          <button type="button" onClick={() => openSheet("hatch")}
            className="mx-auto mt-3 block w-full max-w-[360px] rounded-full bg-[var(--accent)] py-3 text-base font-black text-white shadow-[0_8px_20px_rgba(242,82,139,.35)] active:scale-[.99] transition">
            🥚 孵一颗三丽鸥蛋
          </button>
        ) : (
          <nav aria-label="功能" className="sticky bottom-2 z-40 mx-auto mt-2.5 grid max-w-[400px] grid-cols-7 gap-1 rounded-[26px] border border-[var(--border)] bg-white/92 p-1.5 shadow-[0_8px_24px_rgba(67,48,62,.16)] backdrop-blur-md">
            {([["care", "🤲", "照顾"], ["bag", "🎒", "背包"], ["shop", "🛍️", "商店"], ["dress", "🎀", "换装"], ["park", "🎡", "乐园"], ["dex", "🐾", "图鉴"], ["mine", "💗", "我的"]] as [Tab, string, string][]).map(([id, icon, label]) => (
              <button key={id} type="button" onClick={() => openSheet(id)} aria-label={`打开${label}`} aria-pressed={sheet === id}
                className={`rounded-[20px] py-1 text-center transition active:scale-95 ${sheet === id ? "bg-[var(--accent)] text-white" : "text-[var(--text)]"}`}>
                <span className="block text-[18px] leading-none">{icon}</span>
                <span className="mt-0.5 block whitespace-nowrap text-[11px] font-black leading-tight">{label}</span>
              </button>
            ))}
          </nav>
        )}
        <p className="mt-2 text-center text-[10px] leading-tight text-[var(--dim)]">素材：Tamagotchi Wiki</p>
      </main>

      {notice && (
        <p role="status" className="fixed left-1/2 top-14 z-[70] w-max max-w-[92vw] -translate-x-1/2 rounded-full border border-[var(--border)] bg-white px-4 py-2 text-center text-sm font-black shadow-lg">
          {notice}
        </p>
      )}

      {/* bottom sheet popup: rises for operating, lowers when done so the baby is back in view */}
      {sheet && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={SHEET_TITLES[sheet]}>
          <button type="button" aria-label="关闭弹窗" onClick={closeSheet}
            className={`absolute inset-0 bg-black/25 transition-opacity duration-300 ${sheetShown ? "opacity-100" : "opacity-0"}`} />
          <div className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-[30px] bg-[#fffafc] shadow-[0_-14px_40px_rgba(67,48,62,.28)]"
            style={{
              transform: sheetShown ? `translateY(${sheetDrag}px)` : "translateY(105%)",
              transition: sheetDragStart.current !== null ? "none" : "transform .32s cubic-bezier(.32,.72,.24,1)",
            }}>
            <div className="touch-none select-none px-4 pb-1 pt-2.5"
              onPointerDown={(e) => { sheetDragStart.current = e.clientY; }}
              onPointerMove={(e) => {
                if (sheetDragStart.current === null) return;
                setSheetDrag(Math.max(0, e.clientY - sheetDragStart.current));
              }}
              onPointerUp={() => {
                const d = sheetDrag;
                sheetDragStart.current = null;
                if (d > 72) closeSheet(); else setSheetDrag(0);
              }}
              onPointerCancel={() => { sheetDragStart.current = null; setSheetDrag(0); }}>
              <span aria-hidden className="mx-auto block h-1.5 w-12 rounded-full bg-pink-200" />
              <div className="mt-1.5 flex items-center gap-2">
                <h2 className="flex-1 whitespace-nowrap text-lg font-black">{SHEET_TITLES[sheet]}</h2>
                {sheet === "shop" && (
                  <button type="button" aria-label="打开背包"
                    onClick={() => openSheet("bag")}
                    className="whitespace-nowrap rounded-full bg-pink-100 px-3 py-1.5 text-sm font-black active:scale-95 transition">🎒 背包</button>
                )}
                {(sheet === "shop" || sheet === "care") && (
                  <button type="button" aria-label="打开攻略"
                    onClick={() => { setGuideFrom(sheet); openSheet("guide"); }}
                    className="whitespace-nowrap rounded-full bg-pink-100 px-3 py-1.5 text-sm font-black active:scale-95 transition">📖 攻略</button>
                )}
                {sheet === "guide" && guideFrom && (
                  <button type="button" aria-label="返回" onClick={() => openSheet(guideFrom)}
                    className="whitespace-nowrap rounded-full bg-pink-100 px-3 py-1.5 text-sm font-black active:scale-95 transition">‹ 返回</button>
                )}
                <button type="button" aria-label="收起弹窗" onClick={closeSheet}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pink-100 text-base font-black active:scale-95 transition">⌄</button>
              </div>
            </div>
            <div ref={sheetScrollRef} className="overflow-y-auto overscroll-contain px-3.5 pb-safe pt-2" style={{ maxHeight: "min(56dvh, 560px)", overflowAnchor: "none" }}>
              <div className="pb-5">
                {sheet === "hatch" && (
                  <section className="text-center">
                    <img src={spr("ticket")} alt="Sanrio characters Tamaverse Ticket" className="mx-auto h-32 rounded-2xl object-contain" />
                    <h3 className="mt-2 text-base font-black">孵一颗三丽鸥蛋吧</h3>
                    <HatchForm hatchName={hatchName} setHatchName={setHatchName}
                      hatchGender={hatchGender} setHatchGender={setHatchGender} hatch={hatch} buttonLabel="孵化" />
                  </section>
                )}
                {sheet === "music" && (
                  <MusicPanel prefs={audioPrefs} effectiveTrack={effectiveTrack} previewTrack={previewTrack}
                    audioReady={audioReady} onPrefs={setAudioPrefs} onPreview={setPreviewTrack} />
                )}
                {pet && sheet === "care" && (
                  <CarePanel g={g} pet={pet} mutate={mutate} gain={gain} setScene={setScene} setBubble={setBubble}
                    setTab={openSheet} diary={diary} />
                )}
                {pet && sheet === "guide" && <GuidePanel pet={pet} />}
                {pet && sheet === "dex" && <DexPanel g={g} pet={pet} collected={collected} progress={progress} />}
                {pet && sheet === "bag" && (
                  <BagPanel g={g} pet={pet} mutate={mutate} gain={gain} diary={diary}
                    setG={setG} setScene={setScene} setTab={openSheet}
                    reactAndClose={(kind, say) => { closeSheet(); if (say) setBubble(say); playReaction(kind); }} />
                )}
                {pet && sheet === "shop" && (
                  <ShopPanel g={g}
                    buy={(item) => {
                      const next = structuredClone(g);
                      if (next.coins < item.price) { playSfx("denied"); showNotice("金币不够啦"); return; }
                      const isFood = item.cat === "主食" || item.cat === "零食";
                      if (!isFood && next.owned.includes(item.id)) { playSfx("denied"); showNotice("已经拥有啦"); return; }
                      next.coins -= item.price;
                      if (isFood) next.inventory[item.id] = (next.inventory[item.id] ?? 0) + 1;
                      else next.owned.push(item.id);
                      // 商店只负责买：东西只进背包，穿/摆/换统一在背包里点
                      diary(next, `在商店买了${item.name}，放进背包。`);
                      setG(next);
                      closeSheet();
                      setBagHint(true);
                      window.clearTimeout(bagHintTimer.current);
                      bagHintTimer.current = window.setTimeout(() => setBagHint(false), 7000);
                      setScene("home");
                      setJumpKey((k) => k + 1);
                      setBubble(`${item.name}放进背包啦`);
                      playReaction("buy", { itemId: item.id, floatText: "放进背包啦" });
                    }} />
                )}
                {pet && sheet === "dress" && (
                  <DressPanel g={g} pet={pet} setG={setG} mutate={mutate} diary={diary}
                    setTab={openSheet} onClose={closeSheet} />
                )}
                {pet && sheet === "park" && (
                  <ParkPanel g={g} pet={pet} friend={friend} setFriend={setFriend} setScene={setScene}
                    setBubble={setBubble} mutate={mutate} gain={gain} setG={setG} diary={diary} setNotice={showNotice}
                    hatchName={hatchName} setHatchName={setHatchName} onStartGame={startGame}
                    hatchGender={hatchGender} setHatchGender={setHatchGender}
                    onMarried={() => { closeSheet(); setScene("home"); playReaction("hatch", { sfx: "wedding" }); }} />
                )}
                {pet && sheet === "mine" && (
                  <MinePanel g={g} pet={pet} setG={setG}
                    hatchName={hatchName} setHatchName={setHatchName} hatch={hatch} diary={diary} setNotice={showNotice}
                    hatchGender={hatchGender} setHatchGender={setHatchGender}
                    audioPrefs={audioPrefs} effectiveTrack={effectiveTrack}
                    onOpenMusic={() => openSheet("music")} onReset={resetGame}
                    onSwitched={(name) => { closeSheet(); setFriend(null); setScene("home"); setBubble(`我是${name}，好想你！`); playReaction("greet"); }}
                    onDeleted={({ deletedName, wasCurrent, newActiveName, newActiveSleeping, remaining }) => {
                      if (remaining === 0) {
                        setFriend(null); setScene("home"); setActiveGame("none"); setSettlement(null);
                        setEvo(null); setReaction(null); setBagHint(false);
                        setBubble("你好呀！"); closeSheet();
                        showNotice(`已删除${deletedName}，孵一颗新蛋吧 🥚`);
                      } else if (wasCurrent && newActiveName) {
                        setFriend(null); setScene(newActiveSleeping ? "bedroom" : "home");
                        setBubble(`我是${newActiveName}，好想你！`); setJumpKey((k) => k + 1);
                        showNotice(`已删除${deletedName}，切换到${newActiveName}`);
                      } else {
                        showNotice(`已删除${deletedName}`);
                      }
                    }} />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SceneDecor({ scene }: { scene: Scene }) {
  if (scene === "garden" || scene === "park") return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute left-4 top-10 text-2xl">☀️</span><span className="absolute right-6 top-12 text-xl">☁️</span>
      <span className="absolute bottom-3 left-3 text-lg">🌷🌼</span><span className="absolute bottom-3 right-3 text-lg">🌸🌿</span>
      {scene === "park" && <img src={spr("fur-carousel")} alt="" className="absolute right-2 top-16 h-20 w-20 object-contain opacity-90" />}
    </div>
  );
  if (scene === "bedroom") return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute left-5 top-11 text-xl">🌙</span><span className="absolute right-8 top-14 text-sm">⭐</span>
      <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-5xl">🛏️</span>
    </div>
  );
  if (scene === "bath") return <div aria-hidden className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-6xl">🛁</div>;
  if (scene === "restaurant") return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-8 text-2xl"><span>🍽️</span><span>🧁</span></div>
  );
  if (scene === "runway") return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute left-3 top-11 text-lg">✨</span><span className="absolute right-3 top-11 text-lg">✨</span>
      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-sm font-black tracking-widest text-white/90">FASHION SHOW</span>
    </div>
  );
  if (scene === "studio") return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute left-3 top-11 text-2xl">📸</span><span className="absolute right-4 top-12 text-lg">💖</span>
    </div>
  );
  if (scene === "street") return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute left-4 top-11 text-xl">🪟</span><span className="absolute right-4 top-11 text-lg">🎀</span>
      <span className="absolute bottom-3 right-3 text-lg">🪴</span>
    </div>
  );
}

function StatBar({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="whitespace-nowrap">{icon} {label}</span>
        <span>{value}</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#e8f3ec]">
        <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}
const STAT_DEFS: { key: keyof Stats; icon: string; label: string; color: string }[] = [
  { key: "hunger", icon: "🍙", label: "饱腹", color: "#f5a623" },
  { key: "happy", icon: "💗", label: "快乐", color: "#f2528b" },
  { key: "clean", icon: "🫧", label: "清洁", color: "#4aa8e0" },
  { key: "energy", icon: "⚡", label: "精力", color: "#8b7cf0" },
  { key: "health", icon: "🌿", label: "健康", color: "#3ecf8e" },
  { key: "bond", icon: "🤲", label: "亲密度", color: "#f08a3c" },
];

function CarePanel({ g, pet, mutate, gain, setScene, setBubble, setTab, diary }: {
  g: Game; pet: Pet; mutate: Mutate; gain: (p: Pet, xp: number) => void;
  setScene: (s: Scene) => void; setBubble: (s: string) => void; setTab: (t: Tab) => void;
  diary: (n: Game, t: string) => void;
}) {
  const [openFeed, setOpenFeed] = useState(false);
  const [openChat, setOpenChat] = useState(false);
  const [chat, setChat] = useState("");
  const foods = SHOP.filter((i) => (i.cat === "主食" || i.cat === "零食") && (g.inventory[i.id] ?? 0) > 0);
  const toys = SHOP.filter((i) => i.cat === "玩具" && g.owned.includes(i.id));
  const actions: { icon: string; label: string; coins: number; active?: boolean; fn: () => void }[] = [
    { icon: "🍙", label: "喂食", coins: 2, active: openFeed, fn: () => { setOpenFeed(!openFeed); setScene("restaurant"); } },
    { icon: "🎈", label: "玩耍", coins: 3, fn: () => {
        const toy = toys[Math.floor(Math.random() * toys.length)];
        mutate((n, p) => {
          n.coins += 3; p.stats.happy = clamp(p.stats.happy + 12); p.stats.bond = clamp(p.stats.bond + 3); p.sleeping = false;
          if (toy?.keyTo && p.stage < 3) p.keyUse[toy.keyTo] = (p.keyUse[toy.keyTo] ?? 0) + 1;
          gain(p, 6); diary(n, `陪 ${p.name} 玩了一会儿。`);
        }, toy ? `和${toy.name}一起玩！` : "玩气球，好开心！", "home",
        { reaction: "play", itemId: toy?.id, emoji: "🎈", floatText: "快乐 +12" });
      } },
    { icon: "🫧", label: "洗澡", coins: 2, fn: () => mutate((n, p) => {
        n.coins += 2; p.stats.clean = 100; p.stats.happy = clamp(p.stats.happy + 8); p.sleeping = false; gain(p, 6);
        diary(n, `给 ${p.name} 洗了个澡。`);
      }, "泡泡浴，好舒服", "bath", { reaction: "bath", floatText: "清洁满啦" }) },
    { icon: "🧹", label: "清理", coins: 2, fn: () => mutate((n, p) => {
        n.coins += 2; p.poop = false; p.stats.clean = clamp(p.stats.clean + 25); gain(p, 4);
        diary(n, `帮 ${p.name} 把房间打扫干净。`);
      }, "哇，房间变干净啦", "home", { reaction: "clean", floatText: "清洁 +25" }) },
    { icon: pet.sleeping ? "☀️" : "🌙", label: pet.sleeping ? "起床" : "睡觉", coins: 2, fn: () => mutate((n, p) => {
        n.coins += 2; p.sleeping = !p.sleeping;
        if (p.sleeping) { p.stats.energy = clamp(p.stats.energy + 25); diary(n, `${p.name} 上床睡觉了。`); }
        else diary(n, `${p.name} 睡醒起床啦。`);
        gain(p, 4);
      }, pet.sleeping ? "睡醒啦，伸个懒腰！" : "晚安，做个好梦", pet.sleeping ? "home" : "bedroom",
      { reaction: pet.sleeping ? "wake" : "sleep", floatText: pet.sleeping ? "精力恢复" : "精力 +25" }) },
    { icon: "💊", label: "吃药", coins: 2, fn: () => mutate((n, p) => {
        n.coins += 2; p.sick = false; p.stats.health = clamp(p.stats.health + 35); gain(p, 5);
        diary(n, `给 ${p.name} 吃了药。`);
      }, "唔…吃完药，舒服多了", "home", { reaction: "medicine", floatText: "健康 +35" }) },
    { icon: "🤲", label: "抚摸", coins: 1, fn: () => mutate((n, p) => {
        n.coins += 1; p.stats.bond = clamp(p.stats.bond + 5); p.stats.happy = clamp(p.stats.happy + 6); gain(p, 3);
      }, "嘿嘿，好舒服～", "home", { reaction: "petting", floatText: "亲密 +5" }) },
    { icon: "💬", label: "聊天", coins: 1, active: openChat, fn: () => setOpenChat(!openChat) },
  ];

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-4 gap-2.5">
        {actions.map((a) => (
          <button key={a.label} type="button" onClick={a.fn} aria-pressed={a.active}
            className={`rounded-[20px] border-2 bg-white px-1 py-2.5 text-center shadow-[0_2px_8px_rgba(242,82,139,.08)] transition active:scale-95 ${a.active ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
            <span className="block text-[30px] leading-none">{a.icon}</span>
            <span className="mt-1.5 block text-[15px] font-black">{a.label}</span>
            <span className="block text-xs font-bold text-amber-600">+{a.coins} 🪙</span>
          </button>
        ))}
      </div>

      {openFeed && (
        <div className={card}>
          <h3 className="font-black">🍙 喂食</h3>
          {foods.length === 0 && <p className="mt-1 text-sm font-bold text-[var(--dim)]">背包里没有食物</p>}
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button type="button" className="rounded-2xl border border-[var(--border)] bg-pink-50/60 p-2 text-center active:scale-95 transition"
              onClick={() => mutate((n, p) => {
                n.coins += 2; p.stats.hunger = clamp(p.stats.hunger + 22); p.sleeping = false; gain(p, 5);
                diary(n, `喂 ${p.name} 吃了家常饭团。`);
              }, "家常饭团，暖暖的", "restaurant", { reaction: "eat", emoji: "🍙", floatText: "饱腹 +22" })}>
              <span className="block text-4xl leading-none">🍙</span>
              <span className="mt-1 block text-sm font-black">家常饭团</span>
              <span className="block text-[11px] font-bold text-[var(--dim)]">饱腹 +22</span>
            </button>
            <button type="button" className="rounded-2xl border border-[var(--border)] bg-pink-50/60 p-2 text-center active:scale-95 transition"
              onClick={() => mutate((n, p) => {
                n.coins += 2; p.stats.hunger = clamp(p.stats.hunger + 14); p.stats.health = clamp(p.stats.health + 4); p.sleeping = false; gain(p, 4);
                diary(n, `喂 ${p.name} 喝了温牛奶。`);
              }, "牛奶好好喝", "restaurant", { reaction: "eat", sfx: "drink", emoji: "🥛", floatText: "饱腹 +14" })}>
              <span className="block text-4xl leading-none">🥛</span>
              <span className="mt-1 block text-sm font-black">温牛奶</span>
              <span className="block text-[11px] font-bold text-[var(--dim)]">饱腹 +14</span>
            </button>
            {foods.map((item) => (
              <button key={item.id} type="button" aria-label={`喂${item.name}`}
                className="rounded-2xl border border-[var(--border)] bg-pink-50/60 p-2 text-center active:scale-95 transition"
                onClick={() => mutate((n, p) => {
                  n.coins += 2;
                  n.inventory[item.id] = Math.max(0, (n.inventory[item.id] ?? 0) - 1);
                  p.stats.hunger = clamp(p.stats.hunger + (item.cat === "主食" ? 34 : 16));
                  p.stats.happy = clamp(p.stats.happy + (item.cat === "零食" ? 12 : 6));
                  if (item.cat === "零食") p.snacks += 1;
                  if (item.keyTo && p.stage < 3) p.keyUse[item.keyTo] = (p.keyUse[item.keyTo] ?? 0) + 1;
                  p.sleeping = false; gain(p, 6);
                  diary(n, `喂 ${p.name} 吃了${item.name}。`);
                }, `${item.name}，好吃！`, "restaurant",
                { reaction: "eat", itemId: item.id, floatText: item.cat === "主食" ? "饱腹 +34" : "心情 +12" })}>
                <img src={spr(item.id)} alt="" className="mx-auto h-12 w-12 object-contain" />
                <span className="mt-0.5 block text-sm font-black">{item.name} ×{g.inventory[item.id]}</span>
                <span className="block text-[11px] font-bold leading-tight text-[var(--dim)]">{item.desc}</span>
              </button>
            ))}
          </div>
          {foods.length === 0 && (
            <button type="button" onClick={() => setTab("shop")} className="mt-3 w-full rounded-full border border-[var(--border)] bg-white py-2 text-sm font-black">
              🛍️ 去商店买食物
            </button>
          )}
        </div>
      )}

      {openChat && (
        <div className={card}>
          <h3 className="font-black">💬 聊天</h3>
          <div className="mt-2 flex gap-2">
            <TapInput ariaLabel="想说的话" value={chat} onChange={setChat} maxLength={40}
              placeholder="跟它说点什么…" className="min-w-0 flex-1 rounded-full border border-pink-200 bg-pink-50 px-4 text-sm outline-none" />
            <button type="button" className="rounded-full bg-[var(--accent)] px-4 font-black text-white"
              onClick={() => {
                if (!chat.trim()) { playSfx("denied"); setBubble("你想说什么呀？"); return; }
                const replies = ["嗯嗯，我听懂啦！", "真的吗？好开心", "你说的我都记在心里", "嘿嘿，和你聊天最开心", "那我们说好了哦"];
                mutate((n, p) => { n.coins += 1; p.stats.bond = clamp(p.stats.bond + 4); p.stats.happy = clamp(p.stats.happy + 5); gain(p, 3); },
                  replies[Math.floor(Math.random() * replies.length)], undefined, { reaction: "chat", floatText: "亲密 +4" });
                setChat("");
              }}>发送</button>
          </div>
        </div>
      )}

    </section>
  );
}

function HatchForm({ hatchName, setHatchName, hatchGender, setHatchGender, hatch, buttonLabel }: {
  hatchName: string; setHatchName: (s: string) => void;
  hatchGender: GenderChoice; setHatchGender: (g: GenderChoice) => void;
  hatch: () => void; buttonLabel: string;
}) {
  const opts: [GenderChoice, string][] = [["M", "♂ 男孩"], ["F", "♀ 女孩"], ["random", "🎲 随机"]];
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <TapInput ariaLabel="宠物名字" value={hatchName} onChange={setHatchName} maxLength={8}
          placeholder="给它取个名字（可不填）" className="min-w-0 flex-1 rounded-full border border-pink-200 bg-pink-50 px-3 text-[13px] outline-none" />
        <button type="button" onClick={hatch} className="shrink-0 rounded-full bg-[var(--accent)] px-5 py-2 font-black text-white shadow">{buttonLabel}</button>
      </div>
      <div className="mt-2.5 flex justify-center gap-1.5" role="group" aria-label="选择性别">
        {opts.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={hatchGender === id} onClick={() => setHatchGender(id)}
            className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-black shadow-sm active:scale-95 transition ${hatchGender === id ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--border)] bg-white"}`}>
            {label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-center text-[11px] font-bold text-[var(--dim)]">性别决定进化线：♂ 男性线 · ♀ 女性线</p>
    </div>
  );
}

function BagPanel({ g, pet, mutate, gain, diary, setG, setScene, setTab, reactAndClose }: {
  g: Game; pet: Pet; mutate: Mutate; gain: (p: Pet, xp: number) => void;
  diary: (n: Game, t: string) => void; setG: (g: Game) => void;
  setScene: (s: Scene) => void; setTab: (t: Tab) => void;
  reactAndClose: (kind: ReactionKind, say?: string) => void;
}) {
  const foods = SHOP.filter((i) => (i.cat === "主食" || i.cat === "零食") && (g.inventory[i.id] ?? 0) > 0);
  const wearables = SHOP.filter((i) => i.cat === "装扮" && g.owned.includes(i.id));
  const toys = SHOP.filter((i) => i.cat === "玩具" && g.owned.includes(i.id));
  const furniture = SHOP.filter((i) => i.cat === "家具" && g.owned.includes(i.id));
  const rooms = SHOP.filter((i) => i.cat === "房间" && g.owned.includes(i.id));
  const isEmpty = foods.length + wearables.length + toys.length + furniture.length + rooms.length === 0;

  const tile = (item: ItemDef, active: boolean, sub: string, action: string, fn: () => void) => (
    <button key={item.id} type="button" onClick={fn} aria-pressed={active} aria-label={`${action}${item.name}`}
      className={`rounded-[18px] border-2 bg-white p-1.5 text-center shadow-[0_2px_8px_rgba(242,82,139,.07)] active:scale-95 transition ${active ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
      <img src={spr(item.id)} alt="" className="mx-auto h-14 w-14 object-contain" />
      <span className="mt-1 block whitespace-nowrap text-[13px] font-black leading-tight">{item.name}</span>
      <span className="block whitespace-nowrap text-[11px] font-bold leading-tight text-[var(--dim)]">{sub}</span>
      <span className={`mt-1 block whitespace-nowrap rounded-full py-1 text-[12px] font-black leading-tight ${active ? "bg-[var(--accent)] text-white" : "bg-pink-100"}`}>{action}</span>
    </button>
  );
  const section = (title: string, items: ReactNode[]) => items.length === 0 ? null : (
    <div>
      <h3 className="text-base font-black">{title}</h3>
      <div className="mt-1.5 grid grid-cols-3 gap-2">{items}</div>
    </div>
  );

  if (isEmpty) {
    return (
      <section className="py-6 text-center">
        <p className="text-6xl" aria-hidden>🎒</p>
        <p className="mt-2 font-black">背包是空的</p>
        <button type="button" onClick={() => setTab("shop")}
          className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-black text-white shadow active:scale-95 transition">
          🛍️ 去商店逛逛
        </button>
      </section>
    );
  }
  return (
    <section className="space-y-3.5">
      {section("🍙 食物", foods.map((item) =>
        tile(item, false, `${item.desc} · ×${g.inventory[item.id]}`, "喂它", () =>
          mutate((n, p) => {
            n.coins += 2;
            n.inventory[item.id] = Math.max(0, (n.inventory[item.id] ?? 0) - 1);
            p.stats.hunger = clamp(p.stats.hunger + (item.cat === "主食" ? 34 : 16));
            p.stats.happy = clamp(p.stats.happy + (item.cat === "零食" ? 12 : 6));
            if (item.cat === "零食") p.snacks += 1;
            if (item.keyTo && p.stage < 3) p.keyUse[item.keyTo] = (p.keyUse[item.keyTo] ?? 0) + 1;
            p.sleeping = false; gain(p, 6);
            diary(n, `喂 ${p.name} 吃了${item.name}。`);
          }, `${item.name}，好吃！`, "restaurant",
          { reaction: "eat", itemId: item.id, floatText: item.cat === "主食" ? "饱腹 +34" : "心情 +12" }))))}
      {section("🎀 装扮", wearables.map((item) =>
        tile(item, pet.equipped === item.id, pet.equipped === item.id ? "穿戴中" : "在背包里",
          pet.equipped === item.id ? "摘下" : "穿上", () =>
            mutate((_n, p) => {
              p.equipped = p.equipped === item.id ? null : item.id;
              p.diy += 1; p.stats.happy = clamp(p.stats.happy + 6); gain(p, 4);
            }, pet.equipped === item.id ? "摘下来啦" : `${item.name}，好看吗？`, "runway",
            { reaction: "dress", floatText: pet.equipped === item.id ? undefined : "新装扮 ✨" }))))}
      {section("🧸 玩具", toys.map((item) =>
        tile(item, false, "在背包里", "一起玩", () =>
          mutate((_n, p) => {
            p.stats.happy = clamp(p.stats.happy + 14); p.stats.bond = clamp(p.stats.bond + 4);
            if (item.keyTo && p.stage < 3) p.keyUse[item.keyTo] = (p.keyUse[item.keyTo] ?? 0) + 1;
            gain(p, 6);
          }, `和${item.name}一起玩！`, "home", { reaction: "play", itemId: item.id, floatText: "快乐 +14" }))))}
      {section("🛋️ 家具", furniture.map((item) =>
        tile(item, g.furniture.includes(item.id), g.furniture.includes(item.id) ? "已摆好" : "在背包里",
          g.furniture.includes(item.id) ? "已摆好" : "摆上", () => {
            const next = structuredClone(g);
            if (!next.furniture.includes(item.id)) next.furniture.push(item.id);
            setG(next); setScene("home"); reactAndClose("room", `${item.name}摆好啦，家里变好看了！`);
          })))}
      {section("🏠 房间", rooms.map((item) =>
        tile(item, g.room === item.id, g.room === item.id ? "使用中" : "在背包里",
          g.room === item.id ? "使用中" : "换上", () => {
            setG({ ...g, room: item.id }); setScene("home"); reactAndClose("room", `换上${item.name}啦，好喜欢！`);
          })))}
      {g.room && (
        <button type="button" onClick={() => { setG({ ...g, room: null }); setScene("home"); reactAndClose("room", "回到默认小屋啦"); }}
          className="w-full rounded-full border border-[var(--border)] bg-white py-2 text-sm font-black">换回默认小屋</button>
      )}
    </section>
  );
}

function ShopPanel({ g, buy }: { g: Game; buy: (item: ItemDef) => void }) {
  const [cat, setCat] = useState("全部");
  const sections = SHOP_CATS.filter((s) => cat === "全部" || s.cat === cat);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {["全部", ...SHOP_CATS.map((s) => s.cat)].map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c}
            className={`rounded-full border px-3 py-1 text-sm font-black whitespace-nowrap shadow-sm ${cat === c ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--border)] bg-white"}`}>
            {c}
          </button>
        ))}
      </div>
      {sections.map(({ cat: c, title }) => (
        <div key={c}>
          <h3 className="text-base font-black">{title}</h3>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {SHOP.filter((i) => i.cat === c).map((item) => {
              const isFood = item.cat === "主食" || item.cat === "零食";
              const owned = !isFood && g.owned.includes(item.id);
              const inBag = g.inventory[item.id] ?? 0;
              return (
                <div key={item.id} className="flex flex-col rounded-[18px] border border-[var(--border)] bg-white p-1.5 text-center shadow-[0_2px_8px_rgba(242,82,139,.07)]">
                  <img src={spr(item.id)} alt={item.name} className="mx-auto h-14 w-14 object-contain" />
                  <p className="mt-1 whitespace-nowrap text-[13px] font-black leading-tight">{item.name}</p>
                  {item.desc && <p className="mt-0.5 flex-1 whitespace-nowrap text-[11px] font-bold text-[var(--dim)]">{item.desc}</p>}
                  {isFood && inBag > 0 && <p className="mt-0.5 whitespace-nowrap text-[11px] font-black text-[var(--accent)]">背包 ×{inBag}</p>}
                  <button type="button" disabled={owned} onClick={() => buy(item)} aria-label={`买${item.name}`}
                    className="mt-1 rounded-full bg-amber-300 px-3 py-1 text-sm font-black text-amber-900 shadow-sm disabled:bg-pink-100 disabled:text-[var(--dim)]">
                    {owned ? "已拥有" : `🪙 ${item.price}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

const MAGIC_TINTS = [40, 90, 140, 190, 240, 290, 330];
const MAGIC_ACCS = ["acc-kuromi-clip", "acc-lace-band", "acc-macaron", "acc-buddy-headband", "acc-v-helmet"];

function DressPanel({ g, pet, setG, mutate, diary, setTab, onClose }: {
  g: Game; pet: Pet; setG: (g: Game) => void; mutate: Mutate;
  diary: (n: Game, t: string) => void; setTab: (t: Tab) => void; onClose: () => void;
}) {
  const equippedItem = SHOP.find((i) => i.id === pet.equipped) ?? null;
  return (
    <section className="space-y-4">
      <div className="rounded-[24px] border-2 border-dashed border-[#e88bb4] bg-gradient-to-br from-pink-50 via-white to-sky-50 p-3 text-center shadow-sm">
        <h3 className="text-base font-black">🧪 魔饮变装</h3>
        <img src={spr(pet.formId)} alt={pet.name} className="mx-auto mt-1 h-16 w-16 object-contain"
          style={{ filter: pet.tint ? `hue-rotate(${pet.tint}deg)` : undefined }} />
        <div className="mt-2 flex justify-center gap-2">
          <button type="button" className="rounded-full bg-[var(--accent)] px-5 py-2 font-black text-white shadow"
            onClick={() => mutate((n, p) => {
              // 纯换装：只改颜色和发饰，不加成长点/DIY/快乐，不触发进化与图鉴解锁
              p.tint = MAGIC_TINTS[Math.floor(Math.random() * MAGIC_TINTS.length)]!;
              p.magicAcc = MAGIC_ACCS[Math.floor(Math.random() * MAGIC_ACCS.length)]!;
              diary(n, `${p.name} 喝了魔饮，变了个颜色还戴上小发饰（还是同一只，只是换了个颜色）。`);
            }, "哇，变色啦！还是我哦", "runway", { noEvolve: true, reaction: "dress", sfx: "magic", floatText: "变色啦 ✨" })}>
            去喝魔饮
          </button>
          {(pet.tint || pet.magicAcc) ? (
            <button type="button" className="rounded-full border border-[var(--border)] bg-white px-4 py-2 font-black"
              onClick={() => mutate((_n, p) => { p.tint = 0; p.magicAcc = null; }, "变回原来的样子啦", "home", { noEvolve: true, reaction: "dress" })}>
              恢复原色
            </button>
          ) : null}
        </div>
      </div>

      <div className={card}>
        <h3 className="text-base font-black">🎀 已穿装扮</h3>
        {equippedItem ? (
          <div className="mt-2 flex items-center gap-3">
            <img src={spr(equippedItem.id)} alt={equippedItem.name} className="h-16 w-16 shrink-0 object-contain" />
            <div className="min-w-0 flex-1">
              <p className="whitespace-nowrap font-black">{equippedItem.name}</p>
              <p className="text-sm font-bold text-[var(--accent)]">穿戴中</p>
            </div>
            <button type="button" className="shrink-0 rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm font-black"
              onClick={() => mutate((_n, p) => { p.equipped = null; }, "摘下来啦", "home", { reaction: "dress" })}>
              摘下
            </button>
          </div>
        ) : (
          <p className="mt-1 text-sm font-bold text-[var(--dim)]">还没穿装扮</p>
        )}
        <button type="button" onClick={() => setTab("bag")}
          className="mt-3 w-full rounded-full bg-pink-100 py-2.5 font-black active:scale-[.99] transition">
          🎒 去背包换装扮
        </button>
      </div>

      <ShellSettings g={g} setG={setG} onClose={onClose} />
    </section>
  );
}

function ShellSettings({ g, setG, onClose }: { g: Game; setG: (g: Game) => void; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  const keyColor = g.keyColor ?? "#c2185b";
  const stickerSet = STICKER_SETS.find((x) => x.id === (g.stickerSet ?? "buddy")) ?? STICKER_SETS[0]!;
  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-black whitespace-nowrap ${active ? "bg-[var(--accent)] text-white" : "bg-pink-50"}`;
  return (
    <div className="rounded-[24px] border border-[var(--border)] bg-white shadow-[0_2px_10px_rgba(242,82,139,.07)]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3.5 text-left">
        <span className="font-black">🥚 蛋机装扮</span>
        <span className="text-sm font-bold text-[var(--dim)]">{open ? "⌃ 收起" : "⌄ 展开"}</span>
      </button>
      {open && (
        <div className="space-y-3.5 border-t border-dashed border-[var(--border)] px-4 pb-4 pt-3">
          <div>
            <p className="text-sm font-black">机壳</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SHELLS.map((s) => (
                <button key={s.id} type="button" aria-label={`机壳${s.name}`} aria-pressed={g.shell === s.id}
                  onClick={() => setG({ ...g, shell: s.id })}
                  className="flex flex-col items-center gap-1">
                  <span className={`block h-11 w-11 rounded-full shadow ${g.shell === s.id ? "ring-[3px] ring-[var(--accent)] ring-offset-2" : "ring-1 ring-black/5"}`}
                    style={{ background: `linear-gradient(140deg,${s.a},${s.b})` }} />
                  <span className="text-[11px] font-bold">{s.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-black">贴钻</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[["rhinestone", "💎 水钻"], ["pearl", "🤍 珍珠"], ["star", "⭐ 星星钻"], ["heart", "💖 爱心"], ["flower", "🌸 樱花"], ["bow", "🎀 蝴蝶结"], ["none", "不贴"]].map(([id, label]) => (
                <button key={id} type="button" onClick={() => setG({ ...g, deco: id! })} aria-pressed={g.deco === id} className={chip(g.deco === id)}>{label}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-black">键字颜色</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {KEY_COLORS.map((c) => (
                <button key={c.id} type="button" aria-label={`键字颜色${c.name}`} aria-pressed={keyColor === c.value}
                  onClick={() => setG({ ...g, keyColor: c.value })}
                  className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-sm font-black ${keyColor === c.value ? "bg-pink-200 ring-2 ring-[var(--accent)]" : "bg-pink-50"}`}>
                  <span aria-hidden className="h-6 w-6 rounded-full border border-pink-200 shadow-inner" style={{ background: c.value }} />
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-black">蛋壳贴图</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {STICKER_SETS.map((set) => (
                <button key={set.id} type="button" aria-label={`蛋壳贴图${set.name}`} aria-pressed={stickerSet.id === set.id}
                  onClick={() => setG({ ...g, stickerSet: set.id })}
                  className={`flex flex-col items-center gap-0.5 rounded-2xl px-1.5 py-1.5 text-sm font-black ${stickerSet.id === set.id ? "bg-pink-200 ring-2 ring-[var(--accent)]" : "bg-pink-50"}`}>
                  <span className="flex items-center justify-center">
                    {set.items.map((id) => <img key={id} src={spr(`sticker-${id}`)} alt="" className="h-[34px] w-[34px] shrink-0 object-contain" />)}
                  </span>
                  <span className="whitespace-nowrap leading-tight">{set.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-black">链条挂件</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {CHARMS.map((f) => (
                <button key={f.id} type="button" aria-label={`挂件${f.name}`} aria-pressed={g.charm === f.id}
                  onClick={() => setG({ ...g, charm: f.id })}
                  className={`flex flex-col items-center rounded-2xl px-0.5 py-1.5 ${g.charm === f.id ? "bg-pink-200 ring-2 ring-[var(--accent)]" : "bg-pink-50"}`}>
                  <img src={spr(f.img)} alt="" className="h-14 w-14 object-contain" />
                  <span className="mt-0.5 whitespace-nowrap text-[11px] font-bold leading-tight">{f.name}</span>
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => { setOpen(false); onClose(); }}
            className="w-full rounded-full bg-[var(--accent)] py-2.5 font-black text-white shadow">
            设置好啦 ⌄
          </button>
        </div>
      )}
    </div>
  );
}

const DEX_FILTERS = [
  { id: "all", label: "🌈 全部" }, { id: "female", label: "♀ 女性线" }, { id: "male", label: "♂ 男性线" },
  { id: "sanrio", label: "🎀 三丽鸥" }, { id: "婴儿", label: "婴儿" }, { id: "儿童", label: "儿童" },
  { id: "青年", label: "青年" }, { id: "成年", label: "成年" },
];
function DexPanel({ g, pet, collected, progress }: { g: Game; pet: Pet; collected: number; progress: number }) {
  const [query, setQuery] = useState("");
  // 搜索框默认收起成小按钮，滑动划过不聚焦弹键盘；点开才展开输入，收起时清空
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchArmed, setSearchArmed] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const searchGuard = useTapGuard();
  const [filter, setFilter] = useState("all");
  const [detail, setDetail] = useState<(typeof DEX_ENTRIES)[number] | null>(null);
  const total = DEX_ENTRIES.length;
  const shown = DEX_ENTRIES.filter((e) => {
    if (filter === "female" || filter === "male" || filter === "sanrio") {
      if (e.line !== filter) return false;
    } else if (filter !== "all" && !e.form.stage.includes(filter)) return false;
    const q = query.trim().toLowerCase();
    if (q && !e.form.cn.includes(q) && !e.form.name.toLowerCase().includes(q)) return false;
    return true;
  });
  const detailOpen = detail ? g.unlocked.includes(detail.form.id) : false;
  return (
    <section className="space-y-3">
      <div className={card}>
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <span className="font-black">已收集 {collected}/{total}</span>
          <span className="rounded-full bg-[#e4f6ec] px-2.5 py-0.5 text-sm font-bold text-teal-700">🥚 待收集 {total - collected}</span>
          <span className="ml-auto font-black text-[var(--accent)]">{progress}%</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#e8f3ec]">
          <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
      {!searchOpen ? (
        <div className="flex items-center gap-2">
          <button type="button" aria-label="搜索图鉴"
            onPointerDown={searchGuard.onPointerDown} onPointerMove={searchGuard.onPointerMove}
            onPointerCancel={searchGuard.onPointerCancel} onPointerUp={searchGuard.onPointerUp}
            onClick={() => {
              if (!searchGuard.isTap()) return;
              flushSync(() => { setSearchOpen(true); setSearchArmed(true); });
              searchRef.current?.focus();
            }}
            className="rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm font-black shadow-sm active:scale-95 transition">
            🔍 {query ? `搜「${query}」` : "搜名字"}
          </button>
          {query && (
            <button type="button" aria-label="清空搜索" onClick={() => setQuery("")}
              className="rounded-full border border-[var(--border)] bg-white px-3.5 py-2 text-sm font-black shadow-sm active:scale-95 transition">
              ✕ 清空
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input ref={searchRef} aria-label="搜索图鉴" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="🔍 搜名字" autoComplete="off" enterKeyHint="search" readOnly={!searchArmed}
            onBlur={() => setSearchArmed(false)}
            onPointerDown={searchGuard.onPointerDown} onPointerMove={searchGuard.onPointerMove}
            onPointerCancel={searchGuard.onPointerCancel} onPointerUp={searchGuard.onPointerUp}
            onClick={() => {
              // 失焦后输入框变只读，滑动划过不弹键盘；明确轻点才重新可编辑并聚焦
              if (searchArmed || !searchGuard.isTap()) return;
              const el = searchRef.current;
              if (el) { el.blur(); el.readOnly = false; el.focus(); }
              setSearchArmed(true);
            }}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-white px-4 py-2.5 text-[15px] shadow-sm outline-none" />
          <button type="button" aria-label="收起搜索并清空"
            onClick={() => { setQuery(""); setSearchOpen(false); setSearchArmed(false); }}
            className="shrink-0 rounded-full border border-[var(--border)] bg-white px-3.5 py-2.5 text-sm font-black shadow-sm active:scale-95 transition">
            ✕ 收起
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {DEX_FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-black whitespace-nowrap shadow-sm ${filter === f.id ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--border)] bg-white"}`}>
            {f.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-[24px] border border-dashed border-[var(--border)] bg-white/70 px-4 py-6 text-center text-sm font-bold text-[var(--dim)]">
          没找到，换个名字试试
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {shown.map((e, i) => {
            const open = g.unlocked.includes(e.form.id);
            const isCurrent = open && pet.formId === e.form.id;
            // 卡片小字缩短到框内：♀ · 婴儿 / ♂ · 青年 / 🎀 · 成年♀，三列窄卡也不溢出
            const shortLine = e.line === "female" ? "♀" : e.line === "male" ? "♂" : "🎀";
            const shortStage = e.form.stage.replace("成年友好期", "成年").replace("三丽鸥成年形态 ", "成年").replace(/期$/, "");
            return (
              <button key={e.line + e.form.id + i} type="button" onClick={() => setDetail(e)}
                aria-label={open ? `查看${e.form.cn}详情` : "查看未解锁形象详情"}
                className={`min-w-0 overflow-hidden rounded-[20px] border-[3px] bg-white p-2 text-center shadow-[0_2px_8px_rgba(242,82,139,.07)] transition active:scale-95 ${isCurrent ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
                <span className={`grid h-[92px] place-items-center rounded-2xl ${open ? "bg-gradient-to-b from-[#e4f6ec] to-pink-50" : "bg-[#e4f6ec]"}`}>
                  {open
                    ? <img src={spr(e.form.id)} alt={`${e.form.name} ${e.form.cn}`} className="h-[84px] w-[84px] object-contain" />
                    : <span className="text-6xl leading-none" aria-hidden>🥚</span>}
                </span>
                <span className="mt-1.5 block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[13px] font-black leading-tight">{open ? e.form.cn : "？？？"}</span>
                <span className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-bold leading-tight text-[var(--dim)]">{shortLine} · {shortStage}</span>
                {isCurrent ? (
                  <span className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-black leading-tight text-[var(--accent)]">● 当前陪你</span>
                ) : open ? (
                  <span className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-bold leading-tight text-[var(--dim)]">✓ 已收集</span>
                ) : (
                  <span className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-bold leading-tight text-[var(--dim)]">待收集</span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {detail && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-5" role="dialog" aria-modal="true"
          aria-label={detailOpen ? `${detail.form.cn}详情` : "未解锁形象详情"}>
          <div className="w-full max-w-xs rounded-[28px] border border-[var(--border)] bg-white p-5 text-center shadow-xl">
            <div className="grid h-44 place-items-center rounded-3xl bg-gradient-to-b from-[#e4f6ec] to-pink-50">
              {detailOpen
                ? <img src={spr(detail.form.id)} alt={`${detail.form.name} ${detail.form.cn}`} className="h-40 w-40 object-contain" />
                : <span className="text-8xl leading-none" aria-hidden>🥚</span>}
            </div>
            <p className="mt-3 text-xl font-black">{detailOpen ? detail.form.cn : "？？？"}</p>
            <p className="text-sm font-bold text-[var(--dim)]">
              {detailOpen ? `${detail.form.name} · ` : ""}{detail.lineLabel} · {detail.form.stage}
            </p>
            <p className="mt-2 text-sm font-bold leading-relaxed">
              {detailOpen ? `进化：${detail.form.cond}` : `线索：${detail.form.cond}`}
            </p>
            {detailOpen && pet.formId === detail.form.id && (
              <p className="mt-1.5 text-sm font-black text-[var(--accent)]">
                ● {pet.name} · 亲密度 {pet.stats.bond}
              </p>
            )}
            <button type="button" onClick={() => setDetail(null)}
              className="mt-4 w-full rounded-full bg-[var(--accent)] py-2.5 font-black text-white shadow">知道啦</button>
          </div>
        </div>
      )}
    </section>
  );
}

function diaryIcon(text: string): string {
  if (/睡觉|上床/.test(text)) return "🌙";
  if (/起床|睡醒/.test(text)) return "☀️";
  if (/洗|澡/.test(text)) return "🫧";
  if (/喂|吃|饭团|牛奶|外卖/.test(text)) return "🍙";
  if (/进化/.test(text)) return "✨";
  if (/孵化|诞生/.test(text)) return "🥚";
  if (/结婚/.test(text)) return "💍";
  if (/商店|买/.test(text)) return "🛍️";
  if (/小游戏|金币/.test(text)) return "⭐";
  if (/散步|花园/.test(text)) return "🌷";
  if (/魔饮|变色/.test(text)) return "🧪";
  if (/改名/.test(text)) return "✏️";
  if (/药/.test(text)) return "💊";
  if (/打扫|清理/.test(text)) return "🧹";
  if (/合照/.test(text)) return "📸";
  if (/巡游/.test(text)) return "🎈";
  if (/时装/.test(text)) return "👗";
  if (/玩/.test(text)) return "🎈";
  if (/切换/.test(text)) return "🔄";
  if (/回来/.test(text)) return "💗";
  return "🐾";
}
function LogPanel({ g }: { g: Game }) {
  return (
    <section className={card}>
      <h3 className="font-black">📖 成长日志</h3>
      {g.diary.length === 0 ? (
        <p className="text-sm font-bold text-[var(--dim)]">还没有记录</p>
      ) : (
        <ul className="mt-1">
          {g.diary.map((d, i) => (
            <li key={i} className="flex items-center gap-2.5 border-b border-dashed border-[var(--border)] py-2.5 last:border-b-0">
              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-pink-50 text-base">{diaryIcon(d.text)}</span>
              <span className="min-w-0 flex-1 text-[15px] font-bold leading-snug">{d.text}</span>
              <span className="shrink-0 text-sm font-bold text-[var(--dim)]">
                {new Date(d.t).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })}{" "}
                {new Date(d.t).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ParkPanel({ g, pet, friend, setFriend, setScene, setBubble, mutate, gain, setG, diary, setNotice, hatchName, setHatchName, onStartGame, onMarried, hatchGender, setHatchGender }: {
  g: Game; pet: Pet; friend: string | null; setFriend: (f: string | null) => void;
  setScene: (s: Scene) => void; setBubble: (s: string) => void; mutate: Mutate;
  gain: (p: Pet, xp: number) => void; setG: (g: Game) => void;
  diary: (n: Game, t: string) => void; setNotice: (s: string) => void;
  hatchName: string; setHatchName: (s: string) => void;
  onStartGame: (game: ParkGame) => void; onMarried: () => void;
  hatchGender: GenderChoice; setHatchGender: (g: GenderChoice) => void;
}) {
  const locked = pet.stage === 0;
  const olderPet = g.pets.find((p) => p.id !== pet.id && p.stage > 0) ?? null;
  function switchToOlder() {
    if (!olderPet) return;
    const next = structuredClone(g);
    next.activeId = olderPet.id;
    diary(next, `切换到 ${olderPet.name} 身边，去乐园玩。`);
    setG(next);
    playSfx("greet");
    setBubble(`我是${olderPet.name}，去乐园玩啦！`);
    setScene("park");
    setNotice(`已切换到${olderPet.name}`);
  }
  const friendName = FRIENDS.find((f) => f.id === friend)?.name ?? "";
  const affinity = friend ? (g.affinity[friend] ?? 0) : 0;
  function friendAct(kind: string) {
    if (!friend) { playSfx("denied"); setNotice("先选一位朋友来访吧"); return; }
    const scenes: Record<string, Scene> = { chat: "home", play: "park", gift: "home", photo: "studio", parade: "street", fashion: "runway", walk: "garden", race: "park" };
    const says: Record<string, string> = {
      chat: `和${friendName}聊得好开心`, play: `和${friendName}一起玩！`, gift: `${friendName}收到礼物好开心`,
      photo: "一起合照，茄子！", parade: "巡游开始啦，跟上队伍", fashion: "时装秀，走起来！", walk: `和${friendName}去花园散步`,
    };
    if (kind === "race") { onStartGame("race"); return; }
    const reactions: Record<string, ReactionKind> = {
      chat: "chat", play: "play", gift: "friend", photo: "photo",
      parade: "parade", fashion: "fashion", walk: "walk",
    };
    mutate((n, p) => {
      n.affinity[friend] = Math.min(100, (n.affinity[friend] ?? 0) + (kind === "gift" ? 14 : 9));
      if (kind === "gift") n.coins = Math.max(0, n.coins - 40);
      if (kind === "walk") p.walk += 1;
      p.stats.happy = clamp(p.stats.happy + 10); p.stats.bond = clamp(p.stats.bond + 3); gain(p, 6);
      diary(n, `和${friendName}一起${kind === "photo" ? "合照" : kind === "parade" ? "看巡游" : kind === "fashion" ? "走时装秀" : "玩耍"}，好感上升。`);
    }, says[kind], scenes[kind], { reaction: reactions[kind] ?? "friend", sfx: kind === "gift" ? "gift" : undefined, floatText: kind === "gift" ? "好感 +14" : "好感 +9" });
  }
  const entryBtn = "min-w-0 overflow-hidden rounded-[20px] border border-[var(--border)] bg-white px-1 py-2.5 text-center shadow-[0_2px_8px_rgba(242,82,139,.07)] disabled:opacity-40 active:scale-95 transition";
  const rewardCls = "block text-[11px] font-black leading-tight text-amber-600";
  return (
    <section className="space-y-3">
      <div className={card}>
        {locked && (olderPet ? (
          <button type="button" onClick={switchToOlder}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 font-black text-white shadow active:scale-[.99] transition">
            <img src={spr(olderPet.formId)} alt="" className="h-8 w-8 object-contain" />
            切换到{olderPet.name}就能玩
          </button>
        ) : (
          <p className="text-center text-sm font-black text-[var(--dim)]">婴儿期还不能玩</p>
        ))}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <button type="button" disabled={locked} className={entryBtn}
            onClick={() => friend ? friendAct("parade") : mutate((_n, p) => { p.stats.happy = clamp(p.stats.happy + 12); gain(p, 6); }, "巡游开始啦！", "street", { reaction: "parade", floatText: "快乐 +12" })}>
            <span className="block text-3xl leading-none">🎈</span><span className="mt-1 block whitespace-nowrap text-sm font-black">看巡游</span>
            <span className={rewardCls}>{friend ? "好感+9" : "快乐+12"}</span>
          </button>
          <button type="button" disabled={locked} className={entryBtn} onClick={() => onStartGame("bubble")}>
            <span className="block text-3xl leading-none">🫧</span><span className="mt-1 block whitespace-nowrap text-sm font-black">点泡泡</span>
            <span className={rewardCls}>30–90🪙</span>
          </button>
          <button type="button" disabled={locked} className={entryBtn} onClick={() => onStartGame("star")}>
            <span className="block text-3xl leading-none">⭐</span><span className="mt-1 block whitespace-nowrap text-sm font-black">接星星</span>
            <span className={rewardCls}>30–110🪙</span>
          </button>
          <button type="button" disabled={locked} className={entryBtn} onClick={() => onStartGame("arrow")}>
            <span className="block text-3xl leading-none">➡️</span><span className="mt-1 block whitespace-nowrap text-sm font-black">方向跳跃</span>
            <span className={rewardCls}>30–78🪙</span>
          </button>
          <button type="button" disabled={locked} className={entryBtn} onClick={() => onStartGame("bond")}>
            <span className="block text-3xl leading-none">💞</span><span className="mt-1 block whitespace-nowrap text-sm font-black">默契互动</span>
            <span className={rewardCls}>30–78🪙</span>
            <span className="block text-[11px] font-black leading-tight text-pink-500">涨亲密</span>
          </button>
          <button type="button" disabled={locked} className={entryBtn}
            onClick={() => {
              if (!friend) setFriend(FRIENDS[Math.floor(Math.random() * FRIENDS.length)]!.id);
              onStartGame("race");
            }}>
            <span className="block text-3xl leading-none">🏁</span><span className="mt-1 block whitespace-nowrap text-sm font-black">朋友竞技</span>
            <span className={rewardCls}>+40🪙</span>
          </button>
        </div>
      </div>

      <div className={card}>
        <h3 className="text-base font-black">{friend ? `💌 ${friendName}来啦 · 一起玩` : "💌 邀请朋友"}</h3>
        {friend && (
          <>
            <div className="mt-2.5"><StatBar icon="💗" label="好感度" value={affinity} color="#f2528b" /></div>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {[["chat", "💬", "聊天"], ["play", "🧸", "一起玩"], ["gift", "🎁", "送礼物"], ["photo", "📸", "合照"],
                ["parade", "🎈", "巡游"], ["fashion", "👗", "时装秀"], ["walk", "🌷", "散步"], ["race", "🏁", "竞技"]].map(([kind, icon, label]) => (
                <button key={kind} type="button" onClick={() => friendAct(kind!)}
                  className="rounded-2xl border border-[var(--border)] bg-pink-50/60 py-2.5 text-sm font-black active:scale-95 transition">
                  <span className="block text-xl leading-none">{icon}</span>
                  <span className="mt-0.5 block whitespace-nowrap">{label}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-center text-[11px] font-bold text-[var(--dim)]">好感+9 · 送礼+14（-40🪙）· 竞技+40🪙</p>
            {pet.stage === 3 && !pet.marriedTo && (
              <div className="mt-3 rounded-[20px] border border-[var(--border)] bg-pink-50/60 p-3 text-center">
                <p className="text-sm font-black">{affinity >= 80 ? "可以结婚啦 💍" : `好感80可结婚（现在${affinity}）`}</p>
                <TapInput ariaLabel="宝宝名字" value={hatchName} onChange={setHatchName} maxLength={8}
                  placeholder="宝宝名字（可不填）" className="mt-2 w-full rounded-full border border-pink-200 bg-white px-4 py-2 text-sm outline-none" />
                <div className="mt-2 flex justify-center gap-1.5" role="group" aria-label="选择宝宝性别">
                  {([["M", "♂ 男孩"], ["F", "♀ 女孩"], ["random", "🎲 随机"]] as [GenderChoice, string][]).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={hatchGender === id} onClick={() => setHatchGender(id)}
                      className={`whitespace-nowrap rounded-full border px-3.5 py-1 text-sm font-black shadow-sm active:scale-95 transition ${hatchGender === id ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--border)] bg-white"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] font-bold text-[var(--dim)]">性别决定进化线：♂ 男性线 · ♀ 女性线</p>
                <button type="button" disabled={affinity < 80}
                  className="mt-2 rounded-full bg-[var(--accent)] px-5 py-2 font-black text-white disabled:bg-pink-200"
                  onClick={() => {
                    const next = structuredClone(g);
                    const p = next.pets.find((x) => x.id === next.activeId)!;
                    p.marriedTo = friend;
                    const baby = newPet(hatchName.trim() || defaultPetName(next), p.gen + 1, hatchGender);
                    next.pets.push(baby); next.activeId = baby.id;
                    if (!next.unlocked.includes(baby.formId)) next.unlocked.push(baby.formId);
                    diary(next, `${p.name} 和${friendName}结婚啦，下一代 ${baby.name} 诞生了！`);
                    setG(next); setHatchName(""); setFriend(null);
                    setBubble(`新宝宝来啦！我是${baby.name}，请多关照！`);
                    onMarried();
                  }}>💍 结婚生下一代</button>
              </div>
            )}
            {pet.marriedTo && <p className="mt-2 text-center text-sm font-black">💍 已和{FRIENDS.find((f) => f.id === pet.marriedTo)?.name}结婚</p>}
          </>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {FRIENDS.map((f) => (
            <button key={f.id} type="button" aria-label={`请${f.name}来访`} aria-pressed={friend === f.id}
              className={`min-w-0 overflow-hidden rounded-[20px] border-2 bg-white p-2 text-center shadow-[0_2px_8px_rgba(242,82,139,.07)] active:scale-95 transition ${friend === f.id ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
              onClick={() => { playSfx("greet"); setFriend(f.id); setScene("home"); setBubble(`${f.name}来啦！`); }}>
              <img src={spr(f.id)} alt="" className="mx-auto h-14 w-14 object-contain" />
              <span className="mt-0.5 block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[13px] font-black leading-tight">{f.name}</span>
              <span className="block text-[11px] font-bold text-[var(--dim)]">好感 {g.affinity[f.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

type GameReaction = "idle" | "happy" | "jump" | "sad" | "reach-left" | "reach-right" | "spin" | "wave" | "wink" | "laugh" | "clap" | "tilt";

function useBlink() {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    let alive = true;
    let timer = 0;
    const loop = () => {
      timer = window.setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        window.setTimeout(() => alive && setBlink(false), 210);
        if (Math.random() < 0.3) {
          window.setTimeout(() => alive && setBlink(true), 380);
          window.setTimeout(() => alive && setBlink(false), 590);
        }
        loop();
      }, 2800 + Math.random() * 3000);
    };
    loop();
    return () => { alive = false; window.clearTimeout(timer); };
  }, []);
  return blink;
}

/** 游戏画面里的宝宝本体：呼吸待机 + 眼皮/红晕表情 + 大幅动作，装扮跟着一起动。 */
function GamePet({ pet, size = 116, reaction = "idle", reactionKey = 0, hideBadge = false }: {
  pet: Pet; size?: number; reaction?: GameReaction; reactionKey?: number | string; hideBadge?: boolean;
}) {
  const blink = useBlink();
  const cls = reaction === "happy" ? "anim-happy-hop"
    : reaction === "jump" ? "anim-bond-jump"
    : reaction === "sad" ? "anim-game-sad"
    : reaction === "reach-left" ? "anim-reach-left"
    : reaction === "reach-right" ? "anim-reach-right"
    : reaction === "spin" ? "anim-spin-once"
    : reaction === "wave" ? "anim-bond-wave"
    : reaction === "wink" ? "anim-bond-wink"
    : reaction === "laugh" ? "anim-bond-laugh"
    : reaction === "clap" ? "anim-bond-clap"
    : reaction === "tilt" ? "anim-head-tilt"
    : "";
  const badge = hideBadge ? ""
    : reaction === "happy" || reaction === "laugh" || reaction === "jump" ? "💖"
    : reaction === "sad" || reaction === "tilt" ? "🥺"
    : reaction === "wink" ? "😉"
    : reaction === "wave" ? "👋"
    : reaction === "clap" ? "👏"
    : reaction === "spin" ? "🌀"
    : reaction === "reach-left" || reaction === "reach-right" ? "✨"
    : "";
  const eyes: EyeMode = reaction === "wink" ? "triple"
    : reaction === "laugh" || reaction === "happy" || reaction === "clap" ? "happy"
    : blink && reaction === "idle" ? "blink" : "none";
  const blush = ["laugh", "happy", "clap", "wink", "jump"].includes(reaction);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`${pet.name}（${formById(pet.formId).cn}）`}>
      <span key={reactionKey} className={`relative z-[2] block ${cls}`}>
        <span className="anim-idle-breathe relative block">
          {pet.equipped && ["acc-bow-back", "acc-unicorn-back"].includes(pet.equipped) && (
            <img src={spr(pet.equipped)} alt="" className="absolute -top-3 left-1/2 z-0 object-contain opacity-95"
              style={{ height: size * 0.82, width: size * 0.82, transform: "translateX(-50%)" }} />
          )}
          <span className="relative z-[2] mx-auto block w-fit">
            <img src={spr(pet.formId)} alt={`${pet.name} ${formById(pet.formId).cn}`}
              className="object-contain drop-shadow-lg"
              style={{
                height: size, width: "auto", maxWidth: size * 1.25,
                filter: pet.tint ? `hue-rotate(${pet.tint}deg)` : undefined,
              }} />
            <FaceOverlay eyes={eyes} blush={blush} />
          </span>
          {pet.equipped && !["acc-bow-back", "acc-unicorn-back"].includes(pet.equipped) && (
            <img src={spr(pet.equipped)} alt="" className="absolute left-1/2 z-[3] -translate-x-1/2 object-contain drop-shadow"
              style={{ top: -size * 0.2, height: Math.max(26, size * 0.52), width: Math.max(26, size * 0.52) }} />
          )}
          {pet.magicAcc && (
            <img src={spr(pet.magicAcc)} alt="" className="absolute right-0 z-[3] rotate-12 object-contain drop-shadow"
              style={{ top: -size * 0.2, height: Math.max(22, size * 0.42), width: Math.max(22, size * 0.42) }} />
          )}
        </span>
      </span>
      {(reaction === "laugh" || reaction === "happy") && ["💖", "⭐", "💗"].map((h, i) => (
        <span key={`${reactionKey}-${i}`} aria-hidden className="anim-float-up absolute z-[4] drop-shadow"
          style={{ left: `${8 + i * 38}%`, bottom: size * 0.72, fontSize: Math.max(16, size * 0.24), animationDelay: `${i * 0.28}s` }}>{h}</span>
      ))}
      {reaction === "clap" && (<>
        <span key={`${reactionKey}l`} aria-hidden className="anim-clap-symbol absolute z-[4] drop-shadow" style={{ left: -size * 0.22, top: size * 0.3, fontSize: Math.max(20, size * 0.32) }}>👏</span>
        <span key={`${reactionKey}r`} aria-hidden className="anim-clap-symbol absolute z-[4] drop-shadow" style={{ right: -size * 0.22, top: size * 0.3, fontSize: Math.max(20, size * 0.32), animationDelay: ".18s" }}>👏</span>
      </>)}
      {reaction === "wave" && (
        <span key={`${reactionKey}w`} aria-hidden className="anim-wave-hand absolute z-[4] drop-shadow" style={{ right: -size * 0.2, top: size * 0.08, fontSize: Math.max(22, size * 0.36) }}>👋</span>
      )}
      {badge && (
        <span key={`b${reactionKey}`} aria-hidden
          className={`anim-combo-pop absolute -right-2.5 -top-2.5 z-[4] grid place-items-center rounded-full border border-black/5 bg-white shadow-sm ${size < 60 ? "h-6 w-6 text-xs" : "h-8 w-8 text-base"}`}>
          {badge}
        </span>
      )}
    </div>
  );
}

function GuidePanel({ pet }: { pet: Pet }) {
  const keyItems = SHOP.filter((i) => i.keyTo);
  const counts = Object.entries(pet.keyUse).sort((a, b) => b[1] - a[1]);
  const top = counts[0];
  const money: [string, string, string][] = [
    ["⭐", "接星星", "保底30 · 全接110"],
    ["🫧", "点泡泡", "保底30 · 全破90"],
    ["➡️", "方向跳跃", "保底30 · 全对78"],
    ["💞", "默契互动", "保底30 · 全对78 · 涨亲密"],
    ["🏁", "朋友竞技", "固定 +40"],
    ["🤲", "日常照顾", "玩耍+3 · 照顾+2 · 抚摸/聊天+1"],
    ["🛵", "点外卖", "-30"],
    ["🎁", "送礼物", "-40 · 好感+14"],
  ];
  const stages: [string, string, string][] = [
    ["🥚", "婴儿期", "成长点25 → 儿童期"],
    ["🐣", "儿童期", "75 → 青年期 · 乐园解锁"],
    ["🎀", "青年期", "150 → 成年"],
    ["💍", "成年", "朋友好感80 → 结婚生下一代"],
    ["🧪", "魔饮", "只变色戴发饰"],
  ];
  const row = "flex items-center gap-2 border-b border-dashed border-[var(--border)] py-1.5 last:border-b-0";
  return (
    <section className="space-y-3">
      <div className={card}>
        <h3 className="text-base font-black">🎀 当前倾向</h3>
        {top ? (
          <div className="mt-1.5 flex items-center gap-2">
            <img src={spr(top[0])} alt="" className="h-11 w-11 object-contain" />
            <span className="whitespace-nowrap font-black">{formById(top[0]).cn}</span>
            <span className="whitespace-nowrap text-sm font-black text-[var(--accent)]">×{top[1]}</span>
            {counts.length > 1 && (
              <span className="ml-auto flex flex-wrap justify-end gap-1">
                {counts.slice(1).map(([id, n]) => (
                  <span key={id} className="whitespace-nowrap rounded-full bg-pink-50 px-2 py-0.5 text-[11px] font-bold text-[var(--dim)]">
                    {formById(id).cn} ×{n}
                  </span>
                ))}
              </span>
            )}
          </div>
        ) : (
          <p className="mt-1 text-sm font-bold text-[var(--dim)]">还没有</p>
        )}
        <p className="mt-1.5 text-[11px] font-bold text-[var(--dim)]">成年前用得最多（≥3次）决定成年形态 · 中性食物不影响</p>
      </div>
      <div className={card}>
        <h3 className="text-base font-black">🍙 食物/玩具 → 形态</h3>
        <div className="mt-1">
          {keyItems.map((item) => (
            <div key={item.id} className={row}>
              <img src={spr(item.id)} alt="" className="h-9 w-9 shrink-0 object-contain" />
              <span className="w-[92px] shrink-0 whitespace-nowrap text-sm font-bold">{item.name}</span>
              <span aria-hidden className="text-[var(--dim)]">→</span>
              <img src={spr(item.keyTo!)} alt="" className="h-9 w-9 shrink-0 object-contain" />
              <span className="whitespace-nowrap text-sm font-black">{formById(item.keyTo!).cn}</span>
            </div>
          ))}
        </div>
      </div>
      <div className={card}>
        <h3 className="text-base font-black">🪙 怎么赚钱</h3>
        <div className="mt-1">
          {money.map(([icon, name, desc]) => (
            <div key={name} className={row}>
              <span aria-hidden className="w-6 shrink-0 text-center">{icon}</span>
              <span className="whitespace-nowrap text-sm font-black">{name}</span>
              <span className="ml-auto text-right text-sm font-bold leading-tight text-[var(--dim)]">{desc}</span>
            </div>
          ))}
        </div>
      </div>
      <div className={card}>
        <h3 className="text-base font-black">✨ 进化</h3>
        <p className="mt-0.5 text-[11px] font-bold text-[var(--dim)]">
          当前：{STAGE_NAME[pet.stage]} · 成长点 {pet.xp}{pet.stage < 3 ? `/${STAGE_XP[pet.stage]}` : ""}
        </p>
        <div className="mt-1">
          {stages.map(([icon, name, desc]) => (
            <div key={name} className={row}>
              <span aria-hidden className="w-6 shrink-0 text-center">{icon}</span>
              <span className="whitespace-nowrap text-sm font-black">{name}</span>
              <span className="ml-auto text-right text-sm font-bold leading-tight text-[var(--dim)]">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BubbleGame({ pet, done, onSfx }: { pet: Pet; done: (n: number) => void; onSfx: typeof playSfx }) {
  interface Bubble { id: number; x: number; y: number; size: number; vx: number; vy: number; popped: boolean }
  const stateRef = useRef({
    bubbles: Array.from({ length: 12 }, (_, i): Bubble => ({
      id: i,
      x: 6 + Math.random() * 84,
      y: 6 + Math.random() * 52,
      size: 30 + Math.round(Math.random() * 17),
      vx: (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.2),
      vy: -(0.08 + Math.random() * 0.14),
      popped: false,
    })),
    splashes: [] as { id: number; x: number; y: number; until: number }[],
    petX: 50,
    reaction: "idle" as GameReaction,
    reactionKey: 0,
    reactionUntil: 0,
    feedback: "",
  });
  const [, setTick] = useState(0);
  const s = stateRef.current;
  const popped = s.bubbles.filter((b) => b.popped).length;

  useEffect(() => {
    const t = window.setInterval(() => {
      const st = stateRef.current;
      for (const b of st.bubbles) {
        if (b.popped) continue;
        b.x += b.vx;
        b.y += b.vy;
        if (b.x < 3 || b.x > 90) { b.vx *= -1; b.x = Math.max(3, Math.min(90, b.x)); }
        if (b.y < 4 || b.y > 58) { b.vy *= -1; b.y = Math.max(4, Math.min(58, b.y)); }
      }
      const now = Date.now();
      st.splashes = st.splashes.filter((x) => x.until > now);
      if (st.reaction !== "idle" && now > st.reactionUntil) st.reaction = "idle";
      setTick((v) => v + 1);
    }, 60);
    return () => window.clearInterval(t);
  }, []);

  function pop(b: Bubble) {
    if (b.popped) return;
    b.popped = true;
    const dir: GameReaction = b.x < s.petX ? "reach-left" : "reach-right";
    s.petX = Math.max(17, Math.min(83, b.x + 4));
    s.reaction = dir;
    s.reactionKey += 1;
    s.reactionUntil = Date.now() + 650;
    s.splashes.push({ id: b.id, x: b.x, y: b.y, until: Date.now() + 550 });
    const n = s.bubbles.filter((x) => x.popped).length;
    onSfx("bubblePop", n);
    s.feedback = n === 12 ? "全部戳完啦！" : ["戳破啦！", "啪！", "伸手够到啦！", "好准！"][n % 4]!;
    setTick((v) => v + 1);
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col pt-2" style={{ background: SCENE_BG.bath }} role="application" aria-label="在蛋机里点泡泡">
      <div className="flex items-center justify-between gap-1.5 px-2">
        <span className={gameChip}>点泡泡 · {popped}/12</span>
        <button type="button" onClick={() => done(popped)} aria-label="结束游戏领取奖励" className={gameClaimBtn}>
          {popped === 12 ? `领取 ${30 + popped * 5} 金币` : "结束领取"}
        </button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {s.bubbles.map((b) => !b.popped && (
          <button key={b.id} type="button" aria-label="点泡泡"
            className="absolute rounded-full shadow-inner transition-transform active:scale-90"
            style={{
              left: `${b.x}%`, top: `${b.y}%`, width: b.size, height: b.size, minHeight: 0,
              background: "radial-gradient(circle at 32% 30%, rgba(255,255,255,.95) 0 18%, rgba(190,235,255,.55) 42%, rgba(120,200,245,.45) 100%)",
              border: "2px solid rgba(255,255,255,.9)",
            }}
            onClick={() => pop(b)}>
            <span aria-hidden className="absolute left-[18%] top-[14%] block h-[26%] w-[26%] rounded-full bg-white/90" />
          </button>
        ))}
        {s.splashes.map((x) => (
          <span key={x.id} aria-hidden className="pointer-events-none absolute text-base font-black text-[#1565c0]"
            style={{ left: `${x.x}%`, top: `${x.y}%`, animation: "splash-pop .55s ease-out forwards" }}>啪</span>
        ))}
        {s.feedback && <span className={gameFeedback}>{s.feedback}</span>}
        <div className="absolute bottom-1.5 z-[5] -translate-x-1/2 transition-all duration-300 ease-out" style={{ left: `${s.petX}%` }}>
          <GamePet pet={pet} size={88} reaction={s.reaction} reactionKey={s.reactionKey} />
        </div>
      </div>
    </div>
  );
}

function StarGame({ pet, done, onSfx }: { pet: Pet; done: (n: number) => void; onSfx: typeof playSfx }) {
  interface Star { id: number; x: number; y: number; speed: number; gold: boolean }
  const stateRef = useRef({
    petX: 50,
    stars: [] as Star[],
    spawned: 0,
    caught: 0,
    missed: 0,
    lastSpawn: 0,
    reaction: "idle" as GameReaction,
    reactionKey: 0,
    reactionUntil: 0,
    sparks: [] as { id: number; x: number; until: number }[],
    feedback: "",
    finished: false,
  });
  const [, setTick] = useState(0);
  const s = stateRef.current;
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const t = window.setInterval(() => {
      const st = stateRef.current;
      if (st.finished) return;
      const now = Date.now();
      if (st.spawned < 10 && now - st.lastSpawn > 1050) {
        st.lastSpawn = now;
        const id = st.spawned;
        st.spawned += 1;
        st.stars.push({
          id,
          x: 7 + Math.random() * 86,
          y: -4,
          speed: 2.05 + Math.random() * 0.65,
          gold: id === 3 || id === 7,
        });
      }
      const remain: Star[] = [];
      for (const star of st.stars) {
        star.y += star.speed;
        if (star.y >= 76) {
          if (Math.abs(star.x - st.petX) < 14) {
            st.caught += 1;
            onSfx("starCatch", st.caught);
            st.reaction = "happy";
            st.reactionKey += 1;
            st.reactionUntil = now + 650;
            st.sparks.push({ id: star.id, x: star.x, until: now + 600 });
            st.feedback = star.gold ? "金星接住啦！" : ["接住啦！", "星星入篮！", "好准！"][st.caught % 3]!;
          } else if (star.y >= 97) {
            st.missed += 1;
            onSfx("starMiss");
            st.reaction = "sad";
            st.reactionKey += 1;
            st.reactionUntil = now + 650;
            st.feedback = "漏了一颗，没关系，不扣分";
          } else {
            remain.push(star);
          }
        } else {
          remain.push(star);
        }
      }
      st.stars = remain;
      st.sparks = st.sparks.filter((x) => x.until > now);
      if (st.reaction !== "idle" && now > st.reactionUntil) st.reaction = "idle";
      if (st.spawned >= 10 && st.stars.length === 0) {
        st.finished = true;
        st.feedback = st.caught >= 8 ? "太厉害啦，星星大丰收！" : "玩完啦，开心最重要";
      }
      setTick((v) => v + 1);
    }, 50);
    return () => window.clearInterval(t);
  }, []);

  function moveTo(clientX: number) {
    const el = arenaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    s.petX = Math.max(16, Math.min(84, ((clientX - rect.left) / rect.width) * 100));
    setTick((v) => v + 1);
  }
  function nudge(d: number) {
    s.petX = Math.max(16, Math.min(84, s.petX + d));
    setTick((v) => v + 1);
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col pt-2" role="application" aria-label="在蛋机里接星星"
      style={{ background: "linear-gradient(180deg,#2e2a55 0%,#453e78 62%,#574d94 63%,#665aa8 100%)" }}>
      <div className="flex items-center justify-between gap-1.5 px-2">
        <span className={gameChip}>接星星 · 接到{s.caught} · 剩{Math.max(0, 10 - s.caught - s.missed)}</span>
        <button type="button" onClick={() => done(s.caught)} aria-label="结束游戏领取奖励" className={gameClaimBtn}>
          {s.finished ? `领取 ${30 + s.caught * 8} 金币` : "结束领取"}
        </button>
      </div>
      <div ref={arenaRef} aria-label={`拖动${pet.name}接星星`}
        className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
        onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          moveTo(e.clientX);
        }}
        onPointerMove={(e: ReactPointerEvent<HTMLDivElement>) => { if (draggingRef.current) moveTo(e.clientX); }}
        onPointerUp={() => { draggingRef.current = false; }}
        onPointerCancel={() => { draggingRef.current = false; }}>
        {s.stars.map((star) => (
          <span key={star.id} aria-hidden className="absolute -translate-x-1/2 drop-shadow-lg"
            style={{ left: `${star.x}%`, top: `${star.y}%`, fontSize: star.gold ? 34 : 27 }}>
            {star.gold ? "🌟" : "⭐"}
          </span>
        ))}
        {s.feedback && <span className={gameFeedback}>{s.feedback}</span>}
        <div className="absolute bottom-1.5 z-[5] -translate-x-1/2" style={{ left: `${s.petX}%` }}>
          <GamePet pet={pet} size={86} reaction={s.reaction} reactionKey={s.reactionKey} />
          <span aria-hidden className="absolute -bottom-0.5 left-1/2 z-[6] -translate-x-1/2 text-[34px] leading-none drop-shadow">🧺</span>
        </div>
        {s.finished && (
          <p className="absolute left-1/2 top-[22%] z-10 max-w-[92%] -translate-x-1/2 truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-3 py-1.5 text-sm font-black text-[#43303e] shadow-sm">
            接到 {s.caught} 颗星星
          </p>
        )}
      </div>
      <div className="flex items-center gap-1.5 px-2 pb-2 pt-1">
        <button type="button" aria-label={`${pet.name}向左`} className="min-h-[34px] flex-1 rounded-full border border-black/5 bg-white py-1.5 text-sm font-black text-[#43303e] shadow-sm active:scale-95 transition" onClick={() => nudge(-13)}>◀ 左</button>
        <span className={gameChip}>拖动接星星</span>
        <button type="button" aria-label={`${pet.name}向右`} className="min-h-[34px] flex-1 rounded-full border border-black/5 bg-white py-1.5 text-sm font-black text-[#43303e] shadow-sm active:scale-95 transition" onClick={() => nudge(13)}>右 ▶</button>
      </div>
    </div>
  );
}

function ArrowGame({ pet, done, onSfx }: { pet: Pet; done: (n: number) => void; onSfx: typeof playSfx }) {
  const dirs = [
    { icon: "↑", label: "上", dx: 0, dy: -34 },
    { icon: "↓", label: "下", dx: 0, dy: 16 },
    { icon: "←", label: "左", dx: -44, dy: -10 },
    { icon: "→", label: "右", dx: 44, dy: -10 },
  ];
  const [target, setTarget] = useState(() => Math.floor(Math.random() * 4));
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [round, setRound] = useState(0);
  const [feedback, setFeedback] = useState("看箭头往哪跳");
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [reaction, setReaction] = useState<GameReaction>("idle");
  const [reactionKey, setReactionKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(5);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const timersRef = useRef<number[]>([]);
  useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);

  function press(i: number | null) {
    if (locked || round >= 8) return;
    setLocked(true);
    const correct = i === target;
    onSfx(correct ? "arrowGood" : "arrowBad", combo);
    if (i !== null) setOffset({ x: dirs[i]!.dx, y: dirs[i]!.dy });
    if (correct) {
      setScore((v) => v + 1);
      setCombo((v) => v + 1);
      setReaction("happy");
      setFeedback(combo + 1 >= 3 ? `连对 ${combo + 1} 次！` : "跳对啦！");
    } else {
      setCombo(0);
      setReaction(i === null ? "tilt" : "sad");
      setFeedback(`是「${dirs[target]!.label}」，不扣分`);
    }
    setReactionKey((v) => v + 1);
    timersRef.current.push(window.setTimeout(() => {
      setOffset({ x: 0, y: 0 });
      setReaction("idle");
      setRound((v) => v + 1);
      setTarget(Math.floor(Math.random() * 4));
      setTimeLeft(5);
      setLocked(false);
    }, 680));
  }
  const pressRef = useRef(press);
  pressRef.current = press;

  useEffect(() => {
    if (locked || round >= 8) return;
    const t = window.setInterval(() => {
      setTimeLeft((v) => {
        if (v <= 0.1) {
          window.clearInterval(t);
          pressRef.current(null);
          return 0;
        }
        return Math.max(0, v - 0.1);
      });
    }, 100);
    return () => window.clearInterval(t);
  }, [locked, round, target]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col pt-2" role="application" aria-label="在蛋机里方向跳跃" style={{ background: SCENE_BG.park }}>
      <div className="flex items-center justify-between gap-1.5 px-2">
        <span className={gameChip}>方向跳跃 · {Math.min(round + 1, 8)}/8题 · 对{score}{combo >= 2 && round < 8 ? ` · 连对${combo}` : ""}</span>
        <button type="button" onClick={() => done(score)} aria-label="结束游戏领取奖励" className={gameClaimBtn}>
          {round >= 8 ? `领取 ${30 + score * 6} 金币` : "结束领取"}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 touch-none select-none flex-col overflow-hidden px-2"
        onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => { touchRef.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e: ReactPointerEvent<HTMLDivElement>) => {
          const start = touchRef.current;
          touchRef.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 1 : 0));
        }}>
        <div className="mt-1.5 flex items-center justify-center gap-2">
          {round < 8 ? (
            <span key={`${round}-${target}`} aria-label={`往${dirs[target]!.label}跳`}
              className="anim-arrow-pop grid h-11 w-11 shrink-0 place-items-center rounded-full border border-black/5 bg-white text-[28px] font-black leading-none text-[#43303e] shadow-sm">{dirs[target]!.icon}</span>
          ) : (
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-black/5 bg-white text-[22px] leading-none shadow-sm">⭐</span>
          )}
          <span className="min-w-0 truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-2.5 py-1 text-[12px] font-black leading-tight text-[#43303e] shadow-sm">
            {round >= 8 ? `跳对 ${score} 题，太棒啦！` : feedback}
          </span>
        </div>
        <div className="mx-8 mt-1.5 h-1.5 shrink-0 overflow-hidden rounded-full bg-white/70" aria-hidden>
          {round < 8 && (
            <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-100" style={{ width: `${(timeLeft / 5) * 100}%` }} />
          )}
        </div>
        <div className="relative min-h-0 flex-1">
          <div aria-hidden className="absolute bottom-2 left-1/2 h-6 w-36 -translate-x-1/2 rounded-[50%] bg-white/55 shadow-inner" />
          <div className="absolute bottom-1.5 left-1/2 z-[5]"
            style={{ transform: `translate(calc(-50% + ${offset.x}px), ${offset.y}px)`, transition: "transform .34s cubic-bezier(.34,1.56,.64,1)" }}>
            <GamePet pet={pet} size={82} reaction={reaction} reactionKey={reactionKey} />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1.5 px-2 pb-2 pt-1">
        <button type="button" aria-label="向左跳" className="min-h-[38px] rounded-2xl border border-black/5 bg-white py-1.5 text-lg font-black text-[#43303e] shadow-sm active:scale-95 transition" onClick={() => press(2)}>←</button>
        <button type="button" aria-label="向上跳" className="min-h-[38px] rounded-2xl border border-black/5 bg-white py-1.5 text-lg font-black text-[#43303e] shadow-sm active:scale-95 transition" onClick={() => press(0)}>↑</button>
        <button type="button" aria-label="向下跳" className="min-h-[38px] rounded-2xl border border-black/5 bg-white py-1.5 text-lg font-black text-[#43303e] shadow-sm active:scale-95 transition" onClick={() => press(1)}>↓</button>
        <button type="button" aria-label="向右跳" className="min-h-[38px] rounded-2xl border border-black/5 bg-white py-1.5 text-lg font-black text-[#43303e] shadow-sm active:scale-95 transition" onClick={() => press(3)}>→</button>
      </div>
    </div>
  );
}

const BOND_ACTIONS: { id: GameReaction; label: string; icon: string }[] = [
  { id: "jump", label: "跳一跳", icon: "🤸" },
  { id: "spin", label: "转圈圈", icon: "🌀" },
  { id: "wave", label: "挥挥手", icon: "👋" },
  { id: "wink", label: "眨眨眼", icon: "😉" },
  { id: "laugh", label: "开心笑", icon: "😆" },
  { id: "clap", label: "拍拍手", icon: "👏" },
];

function BondGame({ pet, done, onSfx }: { pet: Pet; done: (n: number) => void; onSfx: typeof playSfx }) {
  const [rounds] = useState(() => {
    const list: { action: number; options: number[] }[] = [];
    let prev = -1;
    for (let i = 0; i < 8; i += 1) {
      let action = Math.floor(Math.random() * BOND_ACTIONS.length);
      if (action === prev) action = (action + 1 + Math.floor(Math.random() * 3)) % BOND_ACTIONS.length;
      prev = action;
      const others = BOND_ACTIONS.map((_, idx) => idx).filter((idx) => idx !== action);
      const picks = [action, others.splice(Math.floor(Math.random() * others.length), 1)[0]!, others.splice(Math.floor(Math.random() * others.length), 1)[0]!];
      for (let j = picks.length - 1; j > 0; j -= 1) {
        const k = Math.floor(Math.random() * (j + 1));
        [picks[j], picks[k]] = [picks[k]!, picks[j]!];
      }
      list.push({ action, options: picks });
    }
    return list;
  });
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<"show" | "choose" | "feedback" | "done">("show");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [showKey, setShowKey] = useState(0);
  const [replayed, setReplayed] = useState(false);
  const timersRef = useRef<number[]>([]);
  useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);

  const current = rounds[Math.min(round, 7)]!;
  const action = BOND_ACTIONS[current.action]!;

  useEffect(() => {
    if (phase !== "show") return;
    onSfx("bondCue");
    const t = window.setTimeout(() => setPhase("choose"), round >= 5 ? 1550 : 1750);
    return () => window.clearTimeout(t);
  }, [phase, round, showKey]);

  function pick(i: number) {
    if (phase !== "choose") return;
    onSfx(i === current.action ? "bondGood" : "bondBad");
    setPicked(i);
    setPhase("feedback");
    if (i === current.action) {
      setScore((v) => v + 1);
      setCombo((v) => v + 1);
    } else {
      setCombo(0);
    }
    timersRef.current.push(window.setTimeout(() => {
      setPicked(null);
      setReplayed(false);
      if (round >= 7) {
        setPhase("done");
      } else {
        setRound((v) => v + 1);
        setShowKey((v) => v + 1);
        setPhase("show");
      }
    }, i === current.action ? 1250 : 1650));
  }

  const correct = picked !== null && picked === current.action;
  const reaction: GameReaction = phase === "show" ? action.id
    : phase === "feedback" ? (correct ? "laugh" : action.id)
    : phase === "done" ? "laugh"
    : "idle";
  const headline = phase === "show" ? "看好啦"
    : phase === "choose" ? "刚才做了什么？"
    : phase === "feedback" ? (correct ? (combo >= 3 ? `连对 ${combo} 次` : "答对啦") : `是「${action.label}」哦`)
    : `答对 ${score} 题`;

  return (
    <div className="absolute inset-0 z-30 flex flex-col pt-2" role="application" aria-label="在蛋机里默契互动" style={{ background: SCENE_BG.studio }}>
      <div className="flex items-center justify-between gap-1.5 px-2">
        <span className={gameChip}>默契 · {Math.min(round + 1, 8)}/8题 · 对{score}{combo >= 2 && phase !== "done" ? ` · 连击${combo}` : ""}</span>
        <button type="button" onClick={() => done(score)} aria-label="结束游戏领取奖励" className={gameClaimBtn}>
          {phase === "done" ? `领取 ${30 + score * 6} 金币` : "结束领取"}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2">
        <div className="mt-1.5 flex shrink-0 justify-center">
          <span className="max-w-full truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-3 py-1 text-[12.5px] font-black leading-tight text-[#43303e] shadow-sm">
            {headline}
          </span>
        </div>
        <div className="relative min-h-0 flex-1">
          <div aria-hidden className="absolute bottom-2 left-1/2 h-6 w-36 -translate-x-1/2 rounded-[50%] bg-white/60 shadow-inner" />
          <div className="absolute bottom-1.5 left-1/2 z-[5] -translate-x-1/2">
            <GamePet pet={pet} size={98} reaction={reaction} reactionKey={`${round}-${phase}-${showKey}`} hideBadge />
          </div>
        </div>
      </div>
      <div className="flex min-h-[94px] flex-col px-2 pb-2 pt-1">
        {phase === "choose" ? (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {current.options.map((i) => (
                <button key={i} type="button" aria-label={`选${BOND_ACTIONS[i]!.label}`} onClick={() => pick(i)}
                  className="rounded-2xl border border-black/5 bg-white py-1.5 text-center shadow-sm active:scale-95 transition">
                  <span className="block text-[18px] leading-none">{BOND_ACTIONS[i]!.icon}</span>
                  <span className="mt-1 block whitespace-nowrap text-[12.5px] font-black leading-tight text-[#43303e]">{BOND_ACTIONS[i]!.label}</span>
                </button>
              ))}
            </div>
            {!replayed && (
              <button type="button" className="mt-1.5 min-h-[32px] w-full rounded-full border border-black/5 bg-white py-1.5 text-[12px] font-black text-[#43303e] shadow-sm active:scale-[.99] transition"
                onClick={() => { setReplayed(true); setShowKey((v) => v + 1); setPhase("show"); }}>
                没看清，再看一次
              </button>
            )}
          </>
        ) : (
          <p className="mx-auto my-auto w-fit max-w-full truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-3 py-1.5 text-center text-[12.5px] font-black leading-tight text-[#43303e] shadow-sm">
            {phase === "show" ? "看动作" : phase === "done" ? "点上方按钮领取奖励" : correct ? "答对啦" : `记住啦，是「${action.label}」`}
          </p>
        )}
      </div>
    </div>
  );
}

function RaceGame({ pet, friendId, friendName, done, onSfx }: { pet: Pet; friendId: string; friendName: string; done: () => void; onSfx: typeof playSfx }) {
  const [mine, setMine] = useState(0);
  const [theirs, setTheirs] = useState(0);
  const [cheerKey, setCheerKey] = useState(0);
  const finished = mine >= 100 || theirs >= 100;
  const fanfareRef = useRef(false);
  useEffect(() => {
    if (finished && !fanfareRef.current) { fanfareRef.current = true; onSfx("celebrate"); }
  }, [finished, onSfx]);
  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => setTheirs((v) => Math.min(100, v + 2 + Math.random() * 3)), 300);
    return () => window.clearInterval(t);
  }, [finished]);
  const lane = (label: string, value: number, child: ReactNode) => (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="mb-0.5 flex shrink-0 items-center justify-between gap-2 px-0.5 text-[12px] font-black leading-tight text-[#43303e]">
        <span className="min-w-0 truncate whitespace-nowrap">{label}</span>
        <span className="shrink-0 whitespace-nowrap">{Math.round(value)}%</span>
      </p>
      <div className="relative min-h-[46px] flex-1 overflow-hidden rounded-2xl" style={{ background: "linear-gradient(180deg,#ffeef7 0%,#ffd9ea 68%,#ffc4da 69%,#ffb3d6 100%)" }}>
        <span aria-hidden className="absolute inset-x-2 top-[68%] border-t-2 border-dashed border-white/80" />
        <span aria-hidden className="absolute right-1.5 top-0.5 text-sm">🏁</span>
        <div className="absolute bottom-0.5 transition-all duration-300 ease-out" style={{ left: `calc(${Math.min(value, 100) * 0.76}% + 2px)` }}>
          {child}
        </div>
      </div>
    </div>
  );
  return (
    <div className="absolute inset-0 z-30 flex flex-col pt-2" role="application" aria-label="在蛋机里朋友竞技" style={{ background: SCENE_BG.park }}>
      <div className="flex items-center justify-between gap-1.5 px-2">
        <span className={gameChip}>{pet.name} vs {friendName}</span>
        <span className={`${gameChip} shrink-0`}>跑完+40金币</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-2.5 pt-1.5">
        {lane(pet.name, mine, (
          <div className={finished ? "" : "anim-race-bob"}>
            <GamePet pet={pet} size={46} reaction={finished && mine >= 100 ? "laugh" : "idle"} reactionKey={cheerKey} />
          </div>
        ))}
        {lane(friendName, theirs, (
          <div className={finished ? "" : "anim-race-bob"} style={{ animationDelay: ".18s" }}>
            <img src={spr(friendId)} alt={friendName} className="h-[46px] w-[46px] object-contain drop-shadow" />
          </div>
        ))}
      </div>
      <div className="shrink-0 px-2.5 pb-2 pt-1.5">
        {finished ? (
          <>
            <p className="mx-auto mb-1.5 w-fit max-w-full truncate whitespace-nowrap rounded-full border border-black/5 bg-white px-3 py-1 text-center text-[12.5px] font-black leading-tight text-[#43303e] shadow-sm">{mine >= 100 ? `${pet.name}赢啦！` : `${friendName}先到啦，一样开心！`}</p>
            <button type="button" onClick={done} className="min-h-[42px] w-full whitespace-nowrap rounded-full bg-[var(--accent)] py-2.5 text-[14px] font-black text-white shadow active:scale-[.98] transition">
              领取奖励 40 金币
            </button>
          </>
        ) : (
          <button type="button" className="min-h-[42px] w-full whitespace-nowrap rounded-full bg-[var(--accent)] py-2.5 text-[14px] font-black text-white shadow active:scale-[.98] transition"
            onClick={() => { onSfx("cheer"); setMine((v) => Math.min(100, v + 7)); setCheerKey((v) => v + 1); }}>
            加油跑！
          </button>
        )}
      </div>
    </div>
  );
}

function MinePanel({ g, pet, setG, hatchName, setHatchName, hatch, diary, setNotice, onSwitched, onDeleted, hatchGender, setHatchGender, audioPrefs, effectiveTrack, onOpenMusic, onReset }: {
  g: Game; pet: Pet; setG: (g: Game) => void;
  hatchName: string; setHatchName: (s: string) => void; hatch: () => void;
  diary: (n: Game, t: string) => void; setNotice: (s: string) => void;
  onSwitched: (name: string) => void;
  onDeleted: (info: { deletedName: string; wasCurrent: boolean; newActiveName: string | null; newActiveSleeping: boolean; remaining: number }) => void;
  hatchGender: GenderChoice; setHatchGender: (g: GenderChoice) => void;
  audioPrefs: AudioPrefs; effectiveTrack: TrackId;
  onOpenMusic: () => void; onReset: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const hasDuplicateNames = new Set(g.pets.map((p) => p.name)).size !== g.pets.length;
  return (
    <section className="space-y-3">
      <div className={card}>
        <h3 className="font-black">状态表情 · 现在是「{moodOf(pet).label}」</h3>
        <div className="mt-2.5 grid grid-cols-4 gap-2">
          {EXPRESSIONS.map((e) => (
            <div key={e.id} className={`rounded-2xl border bg-pink-50/60 p-1.5 text-center ${moodOf(pet).id === e.id ? "border-[var(--accent)] ring-1 ring-[var(--accent)]" : "border-[var(--border)]"}`}>
              <div className="relative mx-auto h-12 w-12">
                <img src={spr(pet.formId)} alt="" className="h-12 w-12 object-contain" />
                <span aria-hidden className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-sm shadow">{e.face}</span>
              </div>
              <p className="mt-0.5 whitespace-nowrap text-[11px] font-black">{e.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h3 className="font-black">我的宠物（{g.pets.length}只）</h3>
        {hasDuplicateNames && (
          <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700">
            同名啦，改个名吧
          </p>
        )}
        <div className="mt-2.5 space-y-2.5">
          {g.pets.map((p) => {
            const isCurrent = p.id === g.activeId;
            const pNextXp = p.stage < 3 ? STAGE_XP[p.stage]! : null;
            return (
              <div key={p.id} className={`rounded-[20px] border-2 p-3 ${isCurrent ? "border-[var(--accent)] bg-pink-50" : "border-[var(--border)] bg-white"}`}>
                <div className="flex items-center gap-3">
                  <img src={spr(p.formId)} alt={formById(p.formId).cn} className="h-16 w-16 shrink-0 object-contain"
                    style={{ filter: p.tint ? `hue-rotate(${p.tint}deg)` : undefined }} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-black">
                      <span>{p.name} {p.gender === "F" ? "♀" : "♂"}</span>
                      {isCurrent && (
                        <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-black text-white">● 当前陪你</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[var(--dim)]">
                      {formById(p.formId).name} {formById(p.formId).cn} · {STAGE_NAME[p.stage]} · {p.gender === "F" ? "♀ 女性线" : "♂ 男性线"}
                    </p>
                    <p className="text-xs font-bold text-[var(--dim)]">
                      第{dayOf(p)}天 · 第{p.gen}代 · 成长点 {p.xp}{pNextXp ? `/${pNextXp}` : "（已成年）"} · {moodOf(p).label}{p.sleeping ? " · 睡觉中" : ""}{p.sick ? " · 不舒服" : ""}{p.marriedTo ? " · 💍已结婚" : ""}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-x-5 gap-y-2.5">
                  {STAT_DEFS.map((s) => <StatBar key={s.key} icon={s.icon} label={s.label} value={p.stats[s.key]} color={s.color} />)}
                </div>
                {renamingId === p.id ? (
                  <div className="mt-3 flex gap-1.5">
                    <TapInput ariaLabel={`给${formById(p.formId).cn}改名`} value={renameText} onChange={setRenameText} maxLength={8}
                      placeholder="新名字" className="min-w-0 flex-1 rounded-full border border-pink-200 bg-white px-3.5 text-sm outline-none" />
                    <button type="button" className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-sm font-black text-white"
                      onClick={() => {
                        const name = renameText.trim();
                        if (!name) { playSfx("denied"); setNotice("名字不能为空哦"); return; }
                        const next = structuredClone(g);
                        const target = next.pets.find((x) => x.id === p.id)!;
                        diary(next, `${target.name} 改名叫 ${name} 啦。`);
                        target.name = name;
                        playSfx("ding"); setG(next); setRenamingId(null); setRenameText("");
                        setNotice(`改好啦，现在叫${name}`);
                      }}>保存</button>
                    <button type="button" className="rounded-full border border-[var(--border)] bg-white px-3 py-1.5 text-sm font-black"
                      onClick={() => { setRenamingId(null); setRenameText(""); }}>取消</button>
                  </div>
                ) : confirmDeleteId === p.id ? (
                  <div className="mt-3 rounded-[20px] border border-red-200 bg-red-50 p-3 text-center">
                    <p className="text-sm font-black leading-relaxed">
                      删除「{p.name}」（{formById(p.formId).cn} · {STAGE_NAME[p.stage]}）？
                    </p>
                    <p className="mt-1 text-xs font-bold leading-relaxed text-[var(--dim)]">
                      删了不能恢复。
                      {g.pets.length <= 1
                        ? "删完回到孵蛋开局，金币、背包、图鉴都保留。"
                        : isCurrent
                          ? `会自动切换到${g.pets.find((x) => x.id !== p.id)?.name ?? "另一只"}身边，金币、背包、图鉴都保留。`
                          : "其他宠物、金币、背包、图鉴都不受影响。"}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" onClick={() => setConfirmDeleteId(null)}
                        className="flex-1 rounded-full border border-[var(--border)] bg-white py-2.5 font-black active:scale-95 transition">
                        先不删
                      </button>
                      <button type="button" aria-label={`确认删除${p.name}（${formById(p.formId).cn}）`}
                        className="flex-1 rounded-full bg-red-500 py-2.5 font-black text-white shadow active:scale-95 transition"
                        onClick={() => {
                          const next = structuredClone(g);
                          next.pets = next.pets.filter((x) => x.id !== p.id);
                          diary(next, `和 ${p.name}（${formById(p.formId).cn}）告别了。`);
                          let newActive: Pet | null = null;
                          if (next.activeId === p.id) {
                            newActive = next.pets[0] ?? null;
                            next.activeId = newActive?.id ?? "";
                          }
                          playSfx("denied");
                          setG(next);
                          setConfirmDeleteId(null);
                          onDeleted({
                            deletedName: p.name,
                            wasCurrent: isCurrent,
                            newActiveName: newActive?.name ?? null,
                            newActiveSleeping: newActive?.sleeping ?? false,
                            remaining: next.pets.length,
                          });
                        }}>
                        确认删除
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    {!isCurrent && (
                      <button type="button" aria-label={`切换到${p.name}（${formById(p.formId).cn}）`}
                        className="flex-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-black text-white"
                        onClick={() => { const next = structuredClone(g); next.activeId = p.id; diary(next, `切换到 ${p.name} 身边。`); setG(next); onSwitched(p.name); }}>
                        切换
                      </button>
                    )}
                    <button type="button" aria-label={`给${p.name}（${formById(p.formId).cn}）改名`}
                      className={`rounded-full border border-[var(--border)] bg-white px-3.5 py-1.5 text-sm font-black ${isCurrent ? "flex-1" : ""}`}
                      onClick={() => { setRenamingId(p.id); setRenameText(p.name); }}>
                      ✏️ 改名
                    </button>
                    <button type="button" aria-label={`删除${p.name}（${formById(p.formId).cn}）`}
                      className="shrink-0 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-sm font-black text-red-500 active:scale-95 transition"
                      onClick={() => { setRenamingId(null); setConfirmDeleteId(p.id); }}>
                      🗑️ 删除
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className={card}>
        <h3 className="font-black">🥚 孵新蛋</h3>
        <HatchForm hatchName={hatchName} setHatchName={setHatchName}
          hatchGender={hatchGender} setHatchGender={setHatchGender} hatch={hatch} buttonLabel="孵新蛋" />
      </div>

      <div className={card}>
        <h3 className="font-black">🎵 音乐与音效</h3>
        <p className="mt-1 text-sm font-bold text-[var(--dim)]">
          {audioPrefs.musicOn
            ? `${audioPrefs.mode === "auto" ? "自动跟随场景" : "固定一首"} · 现在播「${trackById(effectiveTrack).name}」`
            : "音乐已关"}
          {audioPrefs.sfxOn ? " · 音效开" : " · 音效关"}
        </p>
        <button type="button" onClick={onOpenMusic}
          className="mt-2.5 w-full rounded-full bg-pink-100 py-2.5 font-black active:scale-[.99] transition">
          🎵 选背景音乐
        </button>
      </div>

      <div className={card}>
        <h3 className="font-black">🔄 重置游戏</h3>
        {!confirmReset ? (
          <button type="button" onClick={() => setConfirmReset(true)}
            className="mt-2.5 w-full rounded-full border border-red-200 bg-red-50 py-2.5 font-black text-red-500 active:scale-[.99] transition">
            重置游戏，重新开始
          </button>
        ) : (
          <div className="mt-2.5 rounded-[20px] border border-red-200 bg-red-50 p-3 text-center">
            <p className="text-sm font-black leading-relaxed">
              宠物、金币、背包、图鉴、日志都会清空，<br />回到孵蛋开局。音乐偏好保留。
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setConfirmReset(false)}
                className="flex-1 rounded-full border border-[var(--border)] bg-white py-2.5 font-black active:scale-95 transition">
                先不重置
              </button>
              <button type="button" onClick={onReset}
                className="flex-1 rounded-full bg-red-500 py-2.5 font-black text-white shadow active:scale-95 transition">
                确认重置
              </button>
            </div>
          </div>
        )}
      </div>

      <LogPanel g={g} />
    </section>
  );
}

function MusicPanel({ prefs, effectiveTrack, previewTrack, audioReady, onPrefs, onPreview }: {
  prefs: AudioPrefs; effectiveTrack: TrackId; previewTrack: TrackId | null; audioReady: boolean;
  onPrefs: (p: AudioPrefs) => void; onPreview: (id: TrackId | null) => void;
}) {
  const status = !prefs.musicOn ? "🔇 音乐已关"
    : !audioReady ? "▶️ 点一下页面，音乐就开始"
    : previewTrack ? `🎧 试听中 · ${trackById(previewTrack).name}`
    : `🎵 播放中 · ${trackById(effectiveTrack).name}`;
  const seg = (active: boolean) =>
    `flex-1 rounded-full py-2 text-sm font-black whitespace-nowrap transition active:scale-95 ${active ? "bg-[var(--accent)] text-white shadow" : "bg-pink-50"}`;
  return (
    <section className="space-y-3">
      <div className={card}>
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-black" role="status">{status}</p>
          <button type="button" aria-label={prefs.musicOn ? "关闭背景音乐" : "打开背景音乐"} aria-pressed={prefs.musicOn}
            onClick={() => { onPreview(null); onPrefs({ ...prefs, musicOn: !prefs.musicOn }); }}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-black shadow-sm active:scale-95 transition ${prefs.musicOn ? "bg-[var(--accent)] text-white" : "bg-pink-100"}`}>
            {prefs.musicOn ? "音乐开" : "音乐关"}
          </button>
        </div>
        <div className="mt-3 flex gap-1.5" role="group" aria-label="播放模式">
          <button type="button" aria-pressed={prefs.mode === "auto"} className={seg(prefs.mode === "auto")}
            onClick={() => { onPreview(null); onPrefs({ ...prefs, mode: "auto", musicOn: true }); }}>
            ✨ 自动跟随场景
          </button>
          <button type="button" aria-pressed={prefs.mode === "fixed"} className={seg(prefs.mode === "fixed")}
            onClick={() => { onPreview(null); onPrefs({ ...prefs, mode: "fixed", musicOn: true }); }}>
            🎧 固定一首
          </button>
        </div>
        {prefs.mode === "auto" && (
          <p className="mt-2 text-center text-[11px] font-bold text-[var(--dim)]">
            家里 lofi · 洗澡泡泡 · 卧室摇篮 · 室外轻快 · 乐园嘉年华
          </p>
        )}
        <div className="mt-3 flex items-center gap-2.5">
          <span className="shrink-0 text-sm font-black">🎵 音量</span>
          <input type="range" aria-label="音乐音量" min={0} max={100} value={Math.round(prefs.musicVol * 100)}
            onChange={(e) => onPrefs({ ...prefs, musicVol: Number(e.target.value) / 100 })}
            className="min-w-0 flex-1 accent-[#f2528b]" />
          <span className="w-10 shrink-0 text-right text-sm font-black">{Math.round(prefs.musicVol * 100)}%</span>
        </div>
      </div>

      <div className="space-y-2">
        {TRACKS.map((t) => {
          const isPlaying = prefs.musicOn && audioReady && effectiveTrack === t.id;
          const isSelected = prefs.mode === "fixed" && prefs.track === t.id;
          const isPreview = previewTrack === t.id;
          return (
            <div key={t.id}
              className={`flex items-center gap-2.5 rounded-[20px] border-2 bg-white px-3 py-2.5 shadow-[0_2px_8px_rgba(242,82,139,.07)] ${isPlaying || isSelected ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pink-50 text-[22px]">{t.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-black leading-tight">{t.name}</p>
                <p className="text-[11px] font-bold leading-tight text-[var(--dim)]">
                  {isPreview ? "试听中" : isPlaying ? "▶ 播放中" : isSelected ? "已选为当前" : "循环播放"}
                </p>
              </div>
              <button type="button" aria-label={isPreview ? `停止试听${t.name}` : `试听${t.name}`} aria-pressed={isPreview}
                onClick={() => {
                  if (isPreview) { onPreview(null); return; }
                  onPrefs({ ...prefs, musicOn: true });
                  onPreview(t.id);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-black active:scale-95 transition ${isPreview ? "bg-[var(--accent)] text-white" : "bg-pink-100"}`}>
                {isPreview ? "⏸ 试听中" : "▶ 试听"}
              </button>
              <button type="button" aria-label={`设为当前背景音乐：${t.name}`} aria-pressed={isSelected}
                onClick={() => { onPreview(null); onPrefs({ ...prefs, mode: "fixed", track: t.id, musicOn: true }); }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-black active:scale-95 transition ${isSelected ? "bg-[var(--accent)] text-white" : "border border-[var(--border)] bg-white"}`}>
                {isSelected ? "当前" : "设为当前"}
              </button>
            </div>
          );
        })}
      </div>

      <div className={card}>
        <div className="flex items-center gap-2">
          <p className="flex-1 font-black">🔔 动作音效</p>
          <button type="button" onClick={() => playSfx("petting")}
            className="shrink-0 rounded-full bg-pink-100 px-3.5 py-1.5 text-sm font-black active:scale-95 transition">
            试听音效
          </button>
          <button type="button" aria-label={prefs.sfxOn ? "关闭动作音效" : "打开动作音效"} aria-pressed={prefs.sfxOn}
            onClick={() => onPrefs({ ...prefs, sfxOn: !prefs.sfxOn })}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-black shadow-sm active:scale-95 transition ${prefs.sfxOn ? "bg-[var(--accent)] text-white" : "bg-pink-100"}`}>
            {prefs.sfxOn ? "音效开" : "音效关"}
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <span className="shrink-0 text-sm font-black">🔔 音量</span>
          <input type="range" aria-label="音效音量" min={0} max={100} value={Math.round(prefs.sfxVol * 100)}
            onChange={(e) => onPrefs({ ...prefs, sfxVol: Number(e.target.value) / 100 })}
            className="min-w-0 flex-1 accent-[#f2528b]" />
          <span className="w-10 shrink-0 text-right text-sm font-black">{Math.round(prefs.sfxVol * 100)}%</span>
        </div>
        <p className="mt-2 text-[11px] font-bold leading-relaxed text-[var(--dim)]">
          吃东西、洗澡、接星星、点泡泡、进化、孵蛋都有各自的声音
        </p>
      </div>
    </section>
  );
}
