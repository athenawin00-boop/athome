/* Snap Diary — 의식주와 한 일로 캐릭터·페르소나의 사진을 만드는 실리태번 확장 (예전 이름: At Home)
 * 게임이 아니다: 게이지·레벨·알림·재촉이 없다. 그림은 "뽑기"를 누를 때만 만든다. */

const MODULE = 'at_home';
const VERSION = '0.18.0';
const PROMPT_KEY = 'at_home_state';
const MAX_JOBS = 2;
const ctx = () => SillyTavern.getContext();

const DEFAULTS = {
    inject: true,
    injectDepth: 4,
    remark: true,
    remarkLang: 'ko',
    profileId: '',
    profileWork: '__same',
    homeLine: true,
    provider: 'openai',
    openaiKey: '',
    openaiBase: 'https://api.openai.com/v1',
    openaiModel: 'gpt-image-2.6-flare',
    quality: 'medium',
    geminiKey: '',
    geminiModel: 'gemini-3.1-flash-image',
    theme: 'auto',
    writer: true,
    naiModel: 'nai-diffusion-4-5-full',
    naiNegative: 'lowres, bad anatomy, bad hands, extra digits, fewer digits, text, watermark, signature, jpeg artifacts, blurry, worst quality',
    naiQuality: 'masterpiece, best quality, very aesthetic, absurdres',
    naiSteps: 28,
    naiScale: 5,
    styleMoved: false,
    quickButton: true,
    archive: [],
    compatKey: '',
    compatBase: '',
    compatModel: '',
    compatModels: [],
    compatEdits: false,
    autoSeed: true,
    saveFormat: 'webp',
    styleMode: 'natural',
    styleManual: '',
    writerChat: true,
    fixed: {},
    openaiModels: [],
    geminiModels: [],
    houses: {},
};

// 2026-12 기준 문서에 있는 이미지 모델. 설정의 "목록 새로 받기"로 계정에서 쓸 수 있는 것을 다시 읽는다.
const MODELS = {
    openai: [['gpt-image-2.6-flare', 'GPT Image 2.6 Flare (빠름)'], ['gpt-image-2.6-sunburst', 'GPT Image 2.6 Sunburst (정밀)'], ['gpt-image-2.5-flare', 'GPT Image 2.5 Flare'], ['gpt-image-2.5-sunburst', 'GPT Image 2.5 Sunburst'], ['gpt-image-2', 'GPT Image 2']],
    compat: [],
    nai: [['nai-diffusion-4-5-full', 'NAI Diffusion V4.5 Full'], ['nai-diffusion-4-5-curated', 'NAI Diffusion V4.5 Curated'], ['nai-diffusion-4-full', 'NAI Diffusion V4 Full'], ['nai-diffusion-3', 'NAI Diffusion Anime V3']],
    gemini: [['gemini-3.1-flash-image', 'Nano Banana 2'], ['gemini-3.1-flash-lite-image', 'Nano Banana 2 Lite (싸고 빠름)'], ['gemini-3-pro-image', 'Nano Banana Pro'], ['gemini-2.5-flash-image', 'Nano Banana (예전 모델)']],
};
// 고정 프롬프트: 시점과 화질은 여기서 정하고, 상황·묘사·배경은 모델이 써서 뒤에 붙인다
const FIXED_DEFAULTS = {
    quality: 'High quality and finely detailed, with coherent lighting and a clean composition. No text, no captions, no watermark, no interface elements.',
    outfit: 'Full-body portrait of a single person, the whole figure from head to shoes inside the frame, eye-level camera, vertical composition.',
    item: 'A single object centered on a plain neutral background, product-shot framing, soft even light.',
    candid: 'Candid snapshot caught mid-moment, as if a friend took it on a phone without warning: natural and unposed, never a stiff studio pose. It is a real snapshot, so it varies from shot to shot: people may glance or smile at the camera, look at each other, or be busy with what they are doing, and the angle, distance and framing change like real phone photos. Follow the direction given for this shot. The reference photos show identity only: do not copy their pose, head angle, gaze, expression, framing, background or lighting.',
    face: 'ID-photo framing of one person: head and shoulders, facing the camera straight on, calm composed expression, plain pure white background, soft flattering beauty lighting, sharp focus on the face. Breathtaking, impossibly perfect beauty, far beyond any real person: the single most gorgeous face imaginable for this character, the level of a legendary idol visual, a world-famous leading actor or a supermodel at their peak, pushed further toward fantasy. Small refined face, flawless symmetry, slim smooth softly tapered jawline with a narrow delicate chin (a slender V-line lower face), high straight nose bridge, large clear deep-set captivating eyes with long lashes, well-shaped brows, full well-defined lips, porcelain-smooth glowing skin, lustrous perfectly styled hair. If the character is a man, make him devastatingly handsome in a refined, elegant way, with the slim lower face of a top male idol or a pretty leading actor: never a wide, square, heavy, long or jutting jaw, no prominent chin, no bulky jaw muscles, no heavy brow ridge, unless the character sheet says so; if a woman, stunningly beautiful; otherwise strikingly, ethereally beautiful. Heavily polished like a luxury beauty campaign or a flawless high-end character render. Beauty takes priority over realism: when in doubt, make the face prettier, more refined and more idealized. Never an average, plain, rough or everyday-looking face; no blemishes, pores, eye bags, wrinkles, sagging, dull skin or tired look unless the character sheet says so.',
};
const OLD_CANDIDS = ['Candid snapshot caught mid-moment, as if a friend took it without warning: nobody looks at the camera or poses for it, unless the scene asked for says so. Each person is absorbed in what they are doing or in the other person; heads turned naturally in three-quarter or profile view, relaxed unposed bodies, natural off-centre framing. The reference photos show identity only: do not copy their pose, head angle, gaze, expression, framing, background or lighting.'];   // v0.14.0까지의 기본값(늘 카메라를 안 봄)
// 스냅은 장마다 다르다: 뽑을 때마다 시선과 구도를 하나씩 골라 준다(안 그러면 늘 같은 쪽만 본다)
const SHOT_GAZE = {
    1: [['looking straight into the camera, caught with a small unguarded smile', 'looking at viewer, light smile'], ['glancing up at the camera as if just called by name', 'looking at viewer, looking up'], ['looking at the camera over the shoulder', 'looking at viewer, looking back'],
        ['eyes on what the hands are doing', 'looking down'], ['looking off to one side at something out of frame', 'looking to the side'], ['laughing, eyes half closed, head tipped', 'laughing, half-closed eyes'], ['looking out of a window or into the distance, lost in thought', 'looking afar'], ['looking at the camera with a mock-annoyed, teasing face', 'looking at viewer, smirk']],
    2: [['both looking at the camera together, heads close', 'looking at viewer'], ['one looks at the camera while the other looks at them', 'looking at viewer, looking at another'], ['looking at each other, mid-conversation', 'looking at another, eye contact'],
        ['both busy with the same thing, eyes on it', 'looking down'], ['one laughing at the camera, the other looking away', 'looking at viewer, laughing, looking away'], ['one glancing at the camera, the other absorbed in what they are doing', 'looking at viewer, looking down']],
};
const SHOT_FRAME = [['close shot from the chest up', 'upper body, close-up'], ['waist-up shot at arm\'s length', 'cowboy shot'], ['taken from slightly above, phone held high', 'from above'], ['taken from a low angle, phone held near the table or floor', 'from below'],
    ['three-quarter view from the side', 'from side'], ['wider shot that lets the surroundings fill most of the frame', 'wide shot'], ['off-centre framing with something blurred in the foreground', 'blurry foreground, depth of field'], ['slightly tilted frame, as if shot in a hurry', 'dutch angle']];
const SHOT_FULL = [['seen from a few steps back at eye level', 'full body'], ['seen from slightly above at a distance', 'full body, from above'], ['seen from a low angle at a distance', 'full body, from below'], ['three-quarter view from the side at a distance', 'full body, from side']];
const ROOM_TAKES = ['in clear morning light', 'in warm late-afternoon light with long shadows', 'at dusk with the lamps just switched on', 'at night, lit only by its own lamps', 'on an overcast day with soft even light', 'with the camera standing at the opposite side of the room', 'with the camera a few steps to the left of the obvious spot', 'with the camera a few steps to the right of the obvious spot', 'with the furniture arranged in a different but sensible layout'];
const any = list => list[Math.floor(Math.random() * list.length)];
const OLD_QUALITY = 'High quality, detailed illustration with coherent lighting and a clean composition. No text, no captions, no watermark, no interface elements.';   // v0.4까지의 기본값(그림체가 섞여 있었다). 그대로 쓰던 사람만 새 기본값으로 바꾼다
// 그림체: 자동(셋 중 하나) 또는 수동(직접 적기)
const STYLES = {
    natural: ['기본', 'Realistic smartphone photo of a real, lived-in place or thing: natural available light, no flash, not a showroom, not an advertisement.'],
    semi: ['반실사', 'Semi-realistic digital painting: realistic proportions and lighting, painterly rendering, soft detailed textures.'],
    real: ['실사', 'Photorealistic photograph: natural light, true-to-life materials and skin texture, realistic depth of field, as if shot on a full-frame camera.'],
    anime: ['애니메이션풍', 'Anime-style illustration: clean line art, cel shading, expressive but harmonious colours.'],
    manual: ['수동', ''],
};
// 기본 그림체에서 사람이 나오는 그림에 쓰는 문장. 화면·앨범·프롬프트 창에는 아래 표시만 보이고, 보낼 때만 풀어 넣는다
const HIDDEN = {"a": "CislKCQqbzokKjw+JiA9aj8tJishaSgybCxuKTsjLiIpbiAnaipsICErLDglbD4jLjs+OyQiICpnanp8fWtvOSIkOCI8KigmIj85JyxpJiI6KGMuKj4iIyNuPyElPyMqPC45IjJgbQAAHWoKBW0vPT1kaw1tKSonPyIiKG46JzokPygqbyQlJikjOm8vOCQhbSE9LSMlLT83by0rIiA0biMgLC52bQAAHWoqbD0mID0lOCQiITtlagUDGW4uJ2oqKDsrPT0jOCkgKyE9ZmsCAhpvKGotPiwpPSgkKCltLytpOiQ/OSs9ZWoFAxluLmknKissNCYnL2spKSc7JjgiLSFgbx0iLmw+Oy0jLyg4bSogLDlrIiI6byIkJDttL28uJSQobT4nJj4kbCQ9bysvIiIqbjsoIS4ibS8hLWo4JSA+IzBqJyMiJTxpJCo4ODwuJSYybCohIC1kawIsOjo7KydsISE4ZCEuNW0vOSgjJy0vIippJiIrJTpjaQQEbCsiLjoiZWwAISAtM2suODpvKiYuLT9gbxomIislOiMwaj8lIToqLWoqIioiKmdqAiI+Oi4uOCohbS89KiIiOihuLiw5PyQoOiYqZA==", "b": "AAcbAx8aDgcecWw4PSppPiMpbS87PSsoJCgqbzsvLSk/KyEqL2s8JSE7JjlrLT5uOyEvaxwfBwIIGBJsOyc8PCsnbC8vPCA5ZWwLLyY9Ii05ISI2aTo5KT4rPT8vayksLSdpOi4+PiEhbjlrKiwtJigmaz85PDoqPj4+KGJvLDMubD4mLjkvZ2wjITwsZmsgJD48ZWojLSQ8PD0zJyltLyEtajgnJCBvPSUlKWNuGyEvMmwgOzw9aiggKC89JTNrPig9KiQoJyltOicsajkpKys9LCQoKT5ibwcFH2wsbigsJC4+JC1vCANrKiwtKmdqDyNtICA9ajkpKSs8IC0lbCwgNiYkLmwkIDsmaipsKScpLy85KSM6bzkvOT8iIGE=", "c": "Gy8qICQ9OyApayAkOCpkKyg4JCEhaTkmLT86PyElJSltPicmPiRgbS0jLCslbD4mLjs6ayoiLTo6aiQibTonLGotLS4rY2kkKjg4PC4lajgkLCIjJj1rKCg+OyFqJCptKCYsJi9ibQ0jLCs5YG0mKigmPyQ0Ym86JyQjOSZvOiEiIm05Jj0iayIsOjo7KydsOSs3PT85KXduAQZqLD4kIyplagUDbSomOz5nbAMBbzo9Li05Ym8HBWsjJCI2aTkjJSMrY2kEBGwlKy4/M2srPy8mJ2ZrAgJuISYjOClhbgEGaikgODxvJiRrOCUrby8rKCljbgwlLyoibSYmLiJmPTgvIyA+MmwkIy4uL2dsAwEbaSU9KT9jPzslKCk+PSotZmsCAhpvOSYqPzknLGQ5JiMiOidn"};
const TOKENS = { a: '{{기본:스냅 사진}}', b: '{{기본:얼굴 유지}}', c: '{{기본:마무리}}' };
function unhide(k) { const raw = atob(HIDDEN[k]); const bytes = Uint8Array.from(raw, (ch, i) => ch.charCodeAt(0) ^ (73 + i % 7)); return new TextDecoder().decode(bytes); }
function expandHidden(text) { let t = String(text || ''); for (const k of Object.keys(TOKENS)) t = t.split(TOKENS[k]).join(unhide(k)); return t; }
const SLOT = /\{\{\s*(묘사|사진 설명|description)\s*\}\}/i;
function styleText(h) {
    const base = S.styleMode === 'manual' ? (SLOT.test(S.styleManual) ? '' : S.styleManual) : (STYLES[S.styleMode] || STYLES.natural)[1];
    return [base, h?.settings.style].filter(Boolean).join(' ');
}
const VIEWS = {
    wide: ['입구에서 넓게', 'Wide-angle interior shot from eye level, standing at the entrance and looking in, the whole room visible.'],
    corner: ['위쪽 모서리에서', 'Interior seen from an upper corner of the room, three-quarter high angle, two walls and the floor visible.'],
    iso: ['미니어처처럼(등각)', 'Isometric cutaway view of the room like a diorama, seen from 45 degrees above with the two near walls removed, the whole floor visible.'],
    top: ['위에서 내려다보기', 'Top-down bird\'s-eye view of the room, every piece of furniture visible from directly above.'],
    front: ['한쪽 벽 정면', 'Straight-on front view of one wall of the room, flat level framing like a stage set.'],
    window: ['창 쪽을 바라보기', 'Interior shot from the back of the room facing the window, light coming in through it.'],
};
const ROOM_SIZES = { '1536x1024': ['가로', '3:2'], '1024x1536': ['세로', '2:3'], '1024x1024': ['정사각', '1:1'] };
const COLLS = {
    room: { title: '방', icon: 'fa-couch', add: '방에 들이기', cats: ['가구', '가전', '소품', '주방', '기타'], en: 'Room' },
    wardrobe: { title: '옷장', icon: 'fa-shirt', add: '옷 넣기', cats: ['겉옷', '상의', '하의', '신발', '기타'], en: 'Wardrobe' },
    books: { title: '물건', icon: 'fa-box-open', add: '물건 넣기', cats: ['책', '잡화', '전자기기', '취미', '먹을 것', '기타'], en: 'Belongings' },   // 키 이름은 예전 '책장' 때 그대로
};
// 일기에 남기는 '한 일'의 종류
const TYPES = { meal: ['먹은 것', 'a meal'], date: ['데이트', 'a date'], shop: ['쇼핑', 'shopping'], out: ['외출', 'an outing'], home: ['집에서', 'time at home'], etc: ['일상', 'something ordinary'] };
function typeOf(m) { return m.type in TYPES ? m.type : 'meal'; }   // 종류가 생기기 전의 기록은 먹은 것이었다
const OLD_FACES = ['ID-photo framing of one person: head and shoulders, facing the camera straight on, calm composed expression, plain pure white background, soft flattering beauty lighting, sharp focus on the face. Breathtaking, impossibly perfect beauty, far beyond any real person: the single most gorgeous face imaginable for this character, the level of a legendary idol visual, a world-famous leading actor or a supermodel at their peak, pushed further toward fantasy. Small sculpted face, flawless symmetry, sharp clean jawline, high straight nose bridge, large clear deep-set captivating eyes with long lashes, well-shaped brows, full well-defined lips, porcelain-smooth glowing skin, lustrous perfectly styled hair. If the character is a man, make him devastatingly handsome; if a woman, stunningly beautiful; otherwise strikingly, ethereally beautiful. Heavily polished like a luxury beauty campaign or a flawless high-end character render. Beauty takes priority over realism: when in doubt, make the face prettier, more refined and more idealized. Never an average, plain, rough or everyday-looking face; no blemishes, pores, eye bags, wrinkles, sagging, dull skin or tired look unless the character sheet says so.',
    'Passport-style ID photo of one person: head and shoulders, facing the camera straight on, calm neutral expression, plain pure white background, soft even frontal light, sharp focus on the face. Strikingly good-looking: a genuinely beautiful, well-proportioned, attractive face with clear healthy skin, believable rather than artificial.',
    'ID-photo framing of one person: head and shoulders, facing the camera straight on, calm composed expression, plain pure white background, soft flattering beauty lighting, sharp focus on the face. Idealized, larger-than-life beauty, the kind seen on a top model, idol or leading actor rather than on an ordinary person: perfectly balanced and symmetrical features, refined jawline, captivating eyes, flawless luminous skin, perfectly styled hair. Polished like a retouched magazine cover or beauty campaign. Never an average, plain or everyday-looking face; no blemishes, pores, eye bags, wrinkles or tired look unless the character sheet says so.'];
const KINDS = { outfit: '입은 모습', room: '방', item: '물건', free: '자유', upload: '올린 사진' };
const SIZES = { outfit: ['1024x1536', '2:3'], room: ['1536x1024', '3:2'], item: ['1024x1024', '1:1'], free: ['1024x1024', '1:1'] };
const FREE_SIZES = { '1024x1024': ['정사각', '1:1'], '1024x1536': ['세로', '2:3'], '1536x1024': ['가로', '3:2'] };
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

let S = null;          // 설정
let $root = null;      // 메인 화면
let mainPopup = null;
let sheet = null;      // 열려 있는 시트 { el, popup }
const st = { mealType: 'etc', photoKeep: true, genPreset: null, drafting: false, sub: null, who: 'char', albumWho: 'all', mealWho: null, seeding: new Set(), seedFailed: new Set(), customModel: false, force: false, together: false, tab: 'home', page: null, date: today(), filter: 'all', cal: false, jobs: new Set(), busy: new Set() };
Object.assign(st, { ctl: new Map(), acting: new Set(), lastFail: null, lost: 0 });   // 뽑는 중인 요청(끊기용), 처리 중인 버튼, 마지막 실패, 끊긴 장수

/* ───────── 작은 도구 ───────── */
function pad(n) { return String(n).padStart(2, '0'); }
function dayOf(ts) { const d = new Date(ts); return `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
/** 연도가 100 미만이어도(가상의 달력) 그대로 만드는 Date */
function mkDate(y, m, d) { const x = new Date(2000, 0, 1); x.setFullYear(y, m, d); return x; }
function hhmm(ts) { return `${pad(new Date(ts).getHours())}:${pad(new Date(ts).getMinutes())}`; }

/* ───────── 이야기 속 시간 ─────────
   롤플은 보통 가상의 날짜로 흘러간다. 일기·달력·오늘 차림·기념일의 "오늘"은 여기서 정한다.
   chat: 채팅 글에 적힌 날짜를 읽음(모델을 부르지 않음) / manual: 직접 입력 / real: 실제 날짜 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON_RE = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const DATE_RES = [
    [/(?<!\d)(\d{4})\s*(?:[-./]|년)\s*(\d{1,2})\s*(?:[-./]|월)\s*(\d{1,2})(?!\d)\s*일?/, m => [+m[1], +m[2], +m[3]]],
    [/(?<!\d)(\d{1,2})월\s*(\d{1,2})일/, m => [null, +m[1], +m[2]]],
    [new RegExp(`\\b${MON_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`, 'i'), m => [m[3] ? +m[3] : null, MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]]],
    [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON_RE}\\b\\.?(?:,?\\s+(\\d{4})\\b)?`, 'i'), m => [m[3] ? +m[3] : null, MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]]],
];
function readTime(t) {
    let m = t.match(/(?<!\d)(\d{1,2}):(\d{2})(?!\d)\s*([AaPp])?\.?[Mm]?/);
    if (m) { let h = +m[1]; const ap = (m[3] || '').toLowerCase(); if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0; return h < 24 && +m[2] < 60 ? `${pad(h)}:${m[2]}` : ''; }
    m = t.match(/(오전|오후|새벽|아침|낮|저녁|밤)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
    if (m) { let h = +m[2]; if (/오후|저녁|밤/.test(m[1] || '') && h < 12 && !(m[1] === '밤' && h < 5)) h += 12; if (/오전|새벽|아침/.test(m[1] || '') && h === 12) h = 0; return h < 24 && +(m[3] || 0) < 60 ? `${pad(h)}:${pad(+(m[3] || 0))}` : ''; }
    return '';
}
/** 글 한 덩이에서 처음 나오는 날짜(+ 바로 옆의 시각). 연도가 없으면 defYear */
function parseStoryTime(text, defYear) {
    const t = String(text || '').replace(/<[^>]+>/g, ' ');
    let best = null;
    for (const [re, pick] of DATE_RES) {
        const m = re.exec(t); if (!m) continue;
        const [y, mo, d] = pick(m);
        if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31) || (y !== null && y < 1)) continue;
        if (!best || m.index < best.i) best = { i: m.index, end: m.index + m[0].length, y, mo, d };
    }
    if (!best) return null;
    const time = readTime(t.slice(best.end, best.end + 40)) || readTime(t.slice(Math.max(0, best.i - 30), best.i));
    return { date: `${String(best.y ?? defYear).padStart(4, '0')}-${pad(best.mo)}-${pad(best.d)}`, time };
}
let chatClock = { key: null, val: null };
function clockOf() { const w = S ? charWho() : null; return (w && S.houses[w.hkey]?.clock) || null; }
/** 최근 답변부터 거슬러 올라가며 날짜가 적힌 글을 찾는다 */
function chatTime() {
    const c = ctx(); const chat = c.chat || [];
    const key = `${c.getCurrentChatId?.()}:${chat.length}:${chat.at(-1)?.mes?.length || 0}:${chat.at(-1)?.swipe_id || 0}`;
    if (chatClock.key === key) return chatClock.val;
    const defYear = Number(String(clockOf()?.date || '').slice(0, 4)) || new Date().getFullYear();
    let val = null;
    for (let i = chat.length - 1, n = 0; i >= 0 && n < 300 && !val; i--, n++) {
        const m = chat[i]; if (!m || m.is_system || !m.mes) continue;
        const r = parseStoryTime(m.mes, defYear); if (r) val = { ...r, idx: i };
    }
    chatClock = { key, val };
    return val;
}
function storyNow() {
    const c = clockOf() || {}; const mode = ['chat', 'manual', 'real'].includes(c.mode) ? c.mode : 'chat';
    const real = { date: dayOf(Date.now()), time: hhmm(Date.now()) };
    if (mode === 'real') return { ...real, mode, src: 'real' };
    if (mode === 'chat') { let r = null; try { r = chatTime(); } catch { /* 채팅 없음 */ } if (r) return { date: r.date, time: r.time || '', mode, src: 'chat', idx: r.idx }; }
    if (c.date) return { date: c.date, time: c.time || '', mode, src: 'manual' };
    return { ...real, mode, src: 'fallback' };
}
function today() { return storyNow().date; }
/** 기록이 남은 날: 이야기 속 날짜를 적어 둔 것은 그 날짜, 예전 기록은 만든 날 */
function sday(x) { return x.sd || dayOf(x.created_at); }
function ensureClock() { const h = rawHouse(charWho()); if (!h) return null; if (!h.clock) h.clock = { mode: 'chat', date: '', time: '' }; return h.clock; }
let lastToday = null;
/** 이야기 속 오늘이 바뀌었으면 보고 있던 날짜도 따라간다 */
function syncToday() { const now = today(); const moved = lastToday !== null && lastToday !== now; if (moved && st.date === lastToday) st.date = now; lastToday = now; return moved; }
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function src(p) { return p ? encodeURI(p.startsWith('/') ? p : '/' + p) : ''; }
function clip(s, n) { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n) : s; }
function dateLabel(d) { const [y, m, dd] = d.split('-').map(Number); return `${m}월 ${dd}일 ${WEEK[mkDate(y, m - 1, dd).getDay()]}요일`; }
function shiftDate(d, n) { const [y, m, dd] = d.split('-').map(Number); return dayOf(mkDate(y, m - 1, dd + n).getTime()); }
function toast(kind, msg, opt) { try { toastr[kind](msg, 'Snap Diary', opt); } catch { /* 알림 없음 */ } }
/** 끝날 때까지 떠 있는 알림. 돌려주는 함수를 부르면 사라진다 */
function working(msg) { let t = null; try { t = toastr.info(msg, 'Snap Diary', { timeOut: 0, extendedTimeOut: 0, tapToDismiss: false }); } catch { /* 알림 없음 */ } return () => { try { if (t) toastr.clear(t, { force: true }); } catch { /* 이미 사라짐 */ } }; }
function save() { persist(); refreshPrompt(); }
/* ───────── 글 자료 보관: settings.json 밖의 파일 ─────────
   실리태번은 settings.json을 자주 통째로 읽고 쓴다. 집(일기·옷·물건·앨범 글)과 저장 칸은 집마다·칸마다
   따로 /user/files/ 아래 JSON 파일로 두고, 어떤 파일이 있는지는 athome-index.json에 적는다.
   코드의 나머지는 예전처럼 S.houses / S.archive를 쓴다(JSON으로 바뀔 때 빠지는 속성으로 붙여 둔다). */
const STORE_INDEX = 'athome-index.json';
const store = { on: false, ready: null, index: null, sig: {}, timer: null, writing: false, again: false, failed: new Set(), blocked: false, warned: 0 };
function persist() { ctx().saveSettingsDebounced(); queueStore(); }
function b64utf8(text) { const b = new TextEncoder().encode(text); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); }
function sigOf(text) { let x = 5381; for (let i = 0; i < text.length; i++) x = ((x << 5) + x + text.charCodeAt(i)) | 0; return text.length + ':' + x; }
async function fileGet(name) {                           // → { ok, text } | { missing: true } | 던짐(연결 문제)
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 15000);
    try {
        const r = await fetch(`/user/files/${name}?t=${Date.now()}`, { cache: 'no-store', signal: ac.signal });
        if (r.status === 404) return { missing: true };
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return { ok: true, text: await r.text() };
    } finally { clearTimeout(t); }
}
async function filePut(name, text) {
    const r = await fetch('/api/files/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ name, data: b64utf8(text) }) });
    if (!r.ok) throw new Error(`파일을 저장하지 못했어요 (${r.status})`);
}
async function fileDel(name) { try { await fetch('/api/files/delete', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ path: `user/files/${name}` }) }); } catch { /* 남아도 무해 */ } }
/** 쓰고, 다시 읽어서 같은지 본다(옮길 때만) */
async function filePutChecked(name, text) {
    await filePut(name, text);
    const g = await fileGet(name);
    if (!g.ok || g.text !== text) throw new Error(`${name} 확인 실패`);
}
function hideData(houses, archive) {                     // settings.json에는 안 들어가고, 코드에서는 예전처럼 보인다
    delete S.houses; delete S.archive;
    Object.defineProperty(S, 'houses', { value: houses, writable: true, enumerable: false, configurable: true });
    Object.defineProperty(S, 'archive', { value: archive, writable: true, enumerable: false, configurable: true });
}
const houseText = (key, h) => JSON.stringify({ v: 1, kind: 'house', key, data: h });
const slotText = a => JSON.stringify({ v: 1, kind: 'slot', data: a });
async function initStore() {
    const legacyH = S.houses || {}, legacyA = S.archive || [];
    const hasLegacy = Object.keys(legacyH).length > 0 || legacyA.length > 0;
    let got;
    try { got = await fileGet(STORE_INDEX); }
    catch (e) { console.error('[Snap Diary] 자료 목록을 읽지 못함', e); store.blocked = true; return; }   // 있는지 없는지 모르면 아무것도 건드리지 않는다
    if (got.missing) return await migrateStore(legacyH, legacyA, hasLegacy);
    let index;
    try { index = JSON.parse(got.text); if (!index || typeof index.houses !== 'object' || !Array.isArray(index.slots)) throw new Error('모양이 다름'); }
    catch (e) { console.error('[Snap Diary] 자료 목록이 깨짐', e); store.blocked = true; return; }
    const houses = {}, archive = [];
    const jobs = [
        ...Object.entries(index.houses).map(([key, file]) => loadOne(file, 'h:' + key, d => { if (d?.kind === 'house' && d.data) houses[key] = d.data; else throw new Error('모양이 다름'); }, () => { delete index.houses[key]; })),
        ...index.slots.map(sl => loadOne(sl.file, 's:' + sl.id, d => { if (d?.kind === 'slot' && d.data) sl.data = d.data; else throw new Error('모양이 다름'); }, () => { sl.gone = true; })),
    ];
    await Promise.all(jobs);
    for (const sl of index.slots) if (sl.data) { archive.push(sl.data); delete sl.data; }
    index.slots = index.slots.filter(sl => !sl.gone);
    store.index = index;
    // 예전 창(옮기기 전 코드)이 settings.json에 다시 써 넣은 것: 목록에 없는 것만 받아들이고, 나머지는 따로 보관한 뒤 뺀다
    if (hasLegacy) {
        try { await filePut(`athome-leftover-${Date.now().toString(36)}.json`, JSON.stringify({ v: 1, kind: 'leftover', houses: legacyH, archive: legacyA })); } catch (e) { console.warn('[Snap Diary] 남은 예전 자료 보관 실패', e); }
        for (const [key, h] of Object.entries(legacyH)) if (!index.houses[key] && !store.failed.has('h:' + key) && h && Object.values(h).some(v => Array.isArray(v) && v.length)) houses[key] = h;
        for (const a of legacyA) if (a?.id && !index.slots.some(sl => sl.id === a.id) && !archive.some(x => x.id === a.id)) archive.push(a);
    }
    hideData(houses, archive);
    store.on = true;
    if (hasLegacy) { saveNow(); queueStore(); }
}
async function loadOne(file, tag, take, onMissing) {
    try {
        const g = await fileGet(file);
        if (g.missing) { console.warn('[Snap Diary] 파일이 없음', file); onMissing(); return; }
        take(JSON.parse(g.text)); store.sig[file] = sigOf(g.text); store.failed.delete(tag);
    } catch (e) { console.error('[Snap Diary] 읽지 못함', file, e); store.failed.add(tag); }
}
/** 처음 한 번: settings.json에 있던 집·저장 칸을 파일로 옮긴다. 전부 쓰고 다시 읽어 확인한 뒤에만 설정에서 뺀다 */
async function migrateStore(legacyH, legacyA, hasLegacy) {
    const index = { v: 1, houses: {}, slots: [] }; const sig = {}; const made = [];
    try {
        if (hasLegacy) { const b = `athome-backup-${Date.now().toString(36)}.json`; await filePutChecked(b, JSON.stringify({ v: 1, kind: 'backup', note: 'settings.json에서 옮기기 직전의 자료', houses: legacyH, archive: legacyA })); index.backup = b; }
        for (const [key, h] of Object.entries(legacyH)) { const f = `athome-h-${newId()}.json`, t = houseText(key, h); made.push(f); await filePutChecked(f, t); index.houses[key] = f; sig[f] = sigOf(t); }
        for (const a of legacyA) { if (!a.id) a.id = newId(); const f = `athome-s-${newId()}.json`, t = slotText(a); made.push(f); await filePutChecked(f, t); index.slots.push({ id: a.id, file: f }); sig[f] = sigOf(t); }
        const it = JSON.stringify(index); await filePutChecked(STORE_INDEX, it); sig[STORE_INDEX] = sigOf(it);
    } catch (e) {
        console.error('[Snap Diary] 파일로 옮기지 못함. 예전처럼 settings.json에 둡니다', e);
        for (const f of made) fileDel(f);
        return;                                          // store.on은 꺼진 채: 예전 방식 그대로 돈다. 다음에 열 때 다시 해 본다
    }
    store.index = index; store.sig = sig;
    hideData(legacyH, legacyA);
    store.on = true;
    if (hasLegacy) { saveNow(); console.log(`[Snap Diary] 집 ${Object.keys(legacyH).length}곳, 저장 칸 ${legacyA.length}개를 파일로 옮겼어요`); }
}
/** 설정에서 뺀 것을 바로 적는다(가능하면 기다리지 않고) */
function saveNow() { const c = ctx(); try { if (typeof c.saveSettings === 'function') c.saveSettings(); else { c.saveSettingsDebounced(); c.saveSettingsDebounced.flush?.(); } } catch { c.saveSettingsDebounced(); } }
function queueStore(ms = 400) { if (!store.on) return; clearTimeout(store.timer); store.timer = setTimeout(flushStore, ms); }
async function flushStore() {
    if (!store.on) return;
    clearTimeout(store.timer);
    if (store.writing) { store.again = true; return; }
    store.writing = true;
    const ix = store.index; let dirty = false;
    try {
        for (const [key, h] of Object.entries(S.houses)) {
            if (store.failed.has('h:' + key)) continue;   // 읽지 못한 파일은 덮어쓰지 않는다
            const f = ix.houses[key] || `athome-h-${newId()}.json`, t = houseText(key, h), g = sigOf(t);
            if (store.sig[f] !== g) { await filePut(f, t); store.sig[f] = g; }
            if (!ix.houses[key]) { ix.houses[key] = f; dirty = true; }
        }
        for (const key of Object.keys(ix.houses)) if (!(key in S.houses) && !store.failed.has('h:' + key)) { delete store.sig[ix.houses[key]]; delete ix.houses[key]; dirty = true; }   // 이름이 바뀐 집: 목록에서만 뺀다(파일은 남겨 둔다)
        for (const a of S.archive) {
            if (!a.id) a.id = newId();
            if (store.failed.has('s:' + a.id)) continue;
            let sl = ix.slots.find(x => x.id === a.id);
            const f = sl?.file || `athome-s-${newId()}.json`, t = slotText(a), g = sigOf(t);
            if (store.sig[f] !== g) { await filePut(f, t); store.sig[f] = g; }
            if (!sl) { ix.slots.push({ id: a.id, file: f }); dirty = true; }
        }
        for (const sl of [...ix.slots]) if (!S.archive.some(a => a.id === sl.id) && !store.failed.has('s:' + sl.id)) { ix.slots = ix.slots.filter(x => x !== sl); delete store.sig[sl.file]; dirty = true; fileDel(sl.file); }   // 사용자가 지운 저장 칸
        const it = JSON.stringify(ix);
        if (dirty || store.sig[STORE_INDEX] !== sigOf(it)) { await filePut(STORE_INDEX, it); store.sig[STORE_INDEX] = sigOf(it); }
        store.warned = 0;
    } catch (e) {
        console.error('[Snap Diary] 자료 저장 실패', e);
        if (!store.warned++) toast('error', '자료를 저장하지 못했어요. 연결을 확인해 주세요. 다시 해 볼게요.');
        store.again = false; store.writing = false; queueStore(5000); return;
    }
    store.writing = false;
    if (store.again) { store.again = false; queueStore(50); }
}
/** 창을 열기 전에: 자료를 다 읽었는지 본다. 못 읽은 것이 있으면 한 번 더 읽어 본다 */
async function storeReady() {
    await store.ready;
    if (store.blocked) { store.blocked = false; store.ready = initStore(); await store.ready; if (store.on) { failStaleJobs(); refreshPrompt(); } }
    else if (store.on && store.failed.size) {
        const ix = store.index;
        await Promise.all([...store.failed].map(tag => {
            const [kind, id] = [tag[0], tag.slice(2)];
            if (kind === 'h' && ix.houses[id]) return loadOne(ix.houses[id], tag, d => { if (d?.kind === 'house' && d.data) S.houses[id] = d.data; else throw new Error('모양이 다름'); }, () => { delete ix.houses[id]; store.failed.delete(tag); });
            const sl = ix.slots.find(x => x.id === id);
            if (kind === 's' && sl) return loadOne(sl.file, tag, d => { if (d?.kind === 'slot' && d.data && !S.archive.some(a => a.id === id)) S.archive.push(d.data); }, () => { ix.slots = ix.slots.filter(x => x !== sl); store.failed.delete(tag); });
            store.failed.delete(tag); return null;
        }));
    }
    if (store.blocked) { toast('error', '저장해 둔 자료를 읽지 못했어요. 연결을 확인하고 새로고침해 주세요.'); return false; }
    if (store.failed.size) {
        const cur = [charWho()?.hkey, userWho()?.hkey].filter(Boolean);
        if (cur.some(k => store.failed.has('h:' + k))) { toast('error', '이 이야기의 자료를 읽지 못했어요. 연결을 확인하고 새로고침해 주세요.'); return false; }
        toast('warning', '다른 이야기나 저장 칸 일부를 읽지 못했어요. 새로고침하면 다시 읽어요.');
    }
    return true;
}
function btn(act, label, cls = '', attr = '') {
    return `<div role="button" tabindex="0" class="ah-btn ${cls}" data-act="${act}" ${attr}>${label}</div>`;
}
// 앨범 사진 구석의 별: 누르면 즐겨찾기를 넣고 뺀다(빈 별/찬 별은 글꼴에 없어서 직접 그린다)
function favStar(e) {
    return `<span role="button" tabindex="0" class="ah-fav ${e.favorite ? 'ah-on' : ''}" data-act="favTile" data-id="${e.id}" title="${e.favorite ? '즐겨찾기 빼기' : '즐겨찾기'}" aria-label="즐겨찾기" aria-pressed="${e.favorite ? 'true' : 'false'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg></span>`;
}
function icon(name) { return `<i class="fa-solid ${name}"></i>`; }

/* ───────── 설정과 집 데이터 ───────── */
function loadSettings() {
    const es = ctx().extensionSettings;
    if (!es[MODULE]) es[MODULE] = {};
    S = es[MODULE];
    for (const k of Object.keys(DEFAULTS)) if (S[k] === undefined) S[k] = structuredClone(DEFAULTS[k]);
    for (const k of Object.keys(FIXED_DEFAULTS)) if (S.fixed[k] === undefined) S.fixed[k] = FIXED_DEFAULTS[k];
    if (S.fixed.quality === OLD_QUALITY) S.fixed.quality = FIXED_DEFAULTS.quality;
    if (OLD_CANDIDS.includes(S.fixed.candid)) S.fixed.candid = FIXED_DEFAULTS.candid;
    if (OLD_FACES.includes(S.fixed.face)) S.fixed.face = FIXED_DEFAULTS.face;   // 고치지 않은 예전 기본값만 새 기본값으로
    if (!S.styleMoved) { S.styleMoved = true; if (S.styleMode === 'semi') S.styleMode = 'natural'; }   // 기본 그림체가 생기기 전의 기본값(반실사)을 쓰던 경우만 옮긴다
    let no = Math.max(0, ...S.archive.map(a => a.no || 0));
    for (const a of S.archive) {   // v0.8까지의 보관(집 하나)을 저장 칸 모양으로
        if (a.house) { if (String(a.owner || '').startsWith('persona:')) { a.user = a.house; a.char = null; a.userName = a.ownerName; a.charName = ''; } else { a.char = a.house; a.user = null; a.charName = a.ownerName; a.userName = ''; } delete a.house; }
        if (!a.no) a.no = ++no;
        if (a.memo === undefined) a.memo = '';
    }
    for (const key of Object.keys(S.houses)) if (key.startsWith('h_')) {   // v0.6의 '채팅별 집'은 아카이브로 옮긴다
        const h = S.houses[key];
        S.archive.push({ id: newId(), no: ++no, memo: '', name: h.meta?.label || '따로 쓰던 집', owner: h.meta?.owner || '', charName: h.meta?.ownerName || '', userName: '', saved_at: h.meta?.created_at || Date.now(), char: h, user: null });
        delete S.houses[key];
    }
}
function newHouse() {
    return { room: [], wardrobe: [], books: [], meals: [], album: [], outfits: [], dates: [], days: [], settings: { look: '', style: '', place: '', roomView: 'wide', roomSize: '1536x1024', roomKeep: true, roomNote: '' } };
}
function curChar() {
    const c = ctx();
    if (c.groupId || c.characterId === undefined || c.characterId === null) return null;
    return c.characters[c.characterId] || null;
}
let personaAvatar = '';   // 지금 페르소나의 아바타 파일 이름(집의 키로 쓴다)
async function readPersona() {
    try { personaAvatar = (await import('/scripts/personas.js')).user_avatar || ''; } catch { personaAvatar = ''; }
}
// 일기와 앨범(밥·사진·메모·기념일)은 캐릭터 쪽에 한 권만 둔다. 옷장·방·물건·차림·설정은 집마다 따로
const BOOK_KEYS = new Set(['meals', 'album', 'days', 'dates']);
function pid() { return personaAvatar || ctx().name1 || 'User'; }
// 집의 키(hkey)는 캐릭터와 페르소나의 짝으로 만든다: 캐릭터나 페르소나가 바뀌면 새 이야기라서 두 집 다 새로 시작한다
function charWho() { const ch = curChar(); return ch ? { name: ch.name, avatar: ch.avatar, hkey: `${ch.avatar}::${pid()}`, legacy: ch.avatar, isUser: false, token: '{{char}}', key: 'char' } : null; }
function userWho() {
    const ch = curChar();
    if (!ch) return null;
    const name = ctx().name1 || 'User';
    return { name, avatar: 'persona:' + pid(), hkey: `persona:${pid()}::${ch.avatar}`, legacy: 'persona:' + pid(), isUser: true, token: '{{user}}', key: 'user' };
}
/** 지금 집 탭에서 보고 있는 집의 주인: 캐릭터 또는 나(페르소나) */
function subj() { return st.who === 'user' ? userWho() : charWho(); }
function houseKey() { return subj()?.hkey || null; }
function prepHouse(h, who) {
    const d = newHouse();
    for (const k of Object.keys(d)) if (h[k] === undefined) h[k] = d[k];
    for (const k of Object.keys(d.settings)) if (h.settings[k] === undefined) h.settings[k] = d.settings[k];
    if (!h.meta) h.meta = { owner: who.avatar, ownerName: who.name, created_at: Date.now() };
    if (h.settings.keepReset === undefined) { h.settings.keepReset = true; h.settings.roomKeep = false; }   // 이전 그림을 참고로 이어 그리는 건 기본으로 끈다
    if (h.seeded === undefined) h.seeded = !!(h.room.length || h.wardrobe.length || h.books.length);   // 예전 집은 다시 채우지 않는다
    return h;
}
function rawHouse(who) {
    if (!who) return null;
    adopt(who);
    if (!S.houses[who.hkey]) S.houses[who.hkey] = newHouse();
    return prepHouse(S.houses[who.hkey], who);
}
/** 있으면 돌려주고 없으면 만들지 않는다 */
function peekHouse(key) { const w = key === 'user' ? userWho() : charWho(); if (w) adopt(w); return w && S.houses[w.hkey] ? prepHouse(S.houses[w.hkey], w) : null; }
/** v0.8까지 캐릭터만으로(또는 페르소나만으로) 저장하던 집을, 처음 여는 짝이 이어받는다 */
function adopt(who) {
    if (!S.houses[who.hkey] && S.houses[who.legacy]) { S.houses[who.hkey] = S.houses[who.legacy]; delete S.houses[who.legacy]; persist(); }
}
/** 지금 보는 집. 내 집일 때도 일기·앨범은 캐릭터 쪽 한 권을 가리킨다 */
function house() {
    const who = subj();
    if (!who) return null;
    const raw = rawHouse(who);
    if (!who.isUser) return raw;
    const book = rawHouse(charWho());
    return new Proxy(raw, { get: (t, k) => BOOK_KEYS.has(k) ? book[k] : t[k], set: (t, k, v) => { (BOOK_KEYS.has(k) ? book : t)[k] = v; return true; } });
}
function whoOf(e) { return e.who || 'char'; }
function whoMeal(m) { return m.who || (m.together ? 'both' : 'char'); }
function whoName(k) { return k === 'both' ? '같이' : k === 'user' ? (ctx().name1 || '나') : (curChar()?.name || '캐릭터'); }
/** v0.7에서 내 집에 따로 남긴 일기·앨범을 지금 캐릭터의 한 권으로 옮긴다(한 번) */
function migratePersona() {
    const w = userWho(); const c = charWho();
    const pu = w && peekHouse('user');
    if (!pu || !c || !['meals', 'album', 'days', 'dates'].some(k => pu[k]?.length)) return;
    const book = rawHouse(c);
    for (const m of pu.meals || []) book.meals.push({ ...m, who: m.together ? 'both' : 'user' });
    for (const e of pu.album || []) book.album.push({ ...e, who: 'user' });
    for (const d of pu.days || []) { const r = book.days.find(x => x.date === d.date); if (!r) book.days.push({ date: d.date, note: d.note || '', char: '' }); else if (d.note && !r.note) r.note = d.note; }
    for (const d of pu.dates || []) book.dates.push(d);
    pu.meals = []; pu.album = []; pu.days = []; pu.dates = [];
    persist();
}
function hasStuff(h) { return !!(h && (h.room.length || h.wardrobe.length || h.books.length || h.meals.length || h.album.length || h.days.length || h.outfits.length || h.dates.length)); }
function storyHasStuff() { return hasStuff(peekHouse('char')) || hasStuff(peekHouse('user')); }
/** 지금 이야기(두 집 + 일기 + 앨범)를 저장 목록에 한 줄로 넣는다 */
function saveStory(title, memo = '') {
    const c = charWho(), u = userWho();
    if (!c || !storyHasStuff()) return null;
    const d = new Date();
    const entry = { id: newId(), no: Math.max(0, ...S.archive.map(a => a.no || 0)) + 1, name: title || `${c.name} × ${u.name}`, memo, saved_at: Date.now(),
        owner: c.avatar, charName: c.name, userName: u.name, char: structuredClone(rawHouse(c)), user: peekHouse('user') ? structuredClone(rawHouse(u)) : null };
    void d;
    S.archive.push(entry);
    return entry;
}
function saveCount(a) {
    const c = a.char || {}, u = a.user || {};
    const n = k => (c[k]?.length || 0) + (u[k]?.length || 0);
    return `방 ${n('room')} · 옷 ${n('wardrobe')} · 물건 ${n('books')} · 사진 ${(c.album || []).filter(e => e.file).length} · 일기 ${new Set([...(c.days || []).map(x => x.date), ...(c.meals || []).map(m => sday(m))]).size}일`;
}
function saveStamp(ts) { const d = new Date(ts); return `${String(d.getFullYear()).slice(2)}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function savesHtml() {
    const c = charWho(), u = userWho();
    const list = [...S.archive].sort((a, b) => (b.owner === c.avatar) - (a.owner === c.avatar) || b.saved_at - a.saved_at);
    const row = a => `<div role="button" tabindex="0" class="ah-brow ${a.owner === c.avatar ? '' : 'ah-other'}" data-act="saveOpen" data-id="${a.id}">
        <span class="ah-bno">${pad(a.no || 0)}</span>
        <span class="ah-btitle"><b>${esc(a.name)}</b><small>${esc(a.charName || '')} × ${esc(a.userName || '')} · ${saveCount(a)}</small>${a.memo ? `<small class="ah-bmemo">${esc(a.memo)}</small>` : ''}</span>
        <span class="ah-bdate">${saveStamp(a.saved_at)}</span></div>`;
    return `<div class="ah-sub">${btn('setBack', '‹', 'ah-round', 'title="설정으로"')}<b>저장 · 불러오기</b></div>
    <div class="ah-setcard"><h4>지금 이야기</h4><div class="ah-big ah-nom">${esc(c.name)} × ${esc(u.name)}</div><div class="ah-dim">${storyHasStuff() ? saveCount({ char: peekHouse('char'), user: peekHouse('user') }) : '아직 비어 있어요'}</div>
        <div class="ah-row ah-wrap">${btn('saveNew', `${icon('fa-floppy-disk')} 새 칸에 저장`, 'ah-pill ah-dark')}${btn('storyNew', `${icon('fa-rotate-left')} 처음부터 새로 시작`, 'ah-pill ah-soft')}</div></div>
    <div class="ah-board"><div class="ah-bhead"><span class="ah-bno">번호</span><span class="ah-btitle">제목</span><span class="ah-bdate">저장한 때</span></div>
        ${list.map(row).join('') || '<div class="ah-empty ah-short">저장한 이야기가 없어요.</div>'}</div>
    <div class="ah-dim">캐릭터나 페르소나가 바뀌면 새 이야기라서 두 집이 비어서 시작해요. 이어 가고 싶은 이야기는 여기서 불러옵니다. 줄을 누르면 제목과 메모를 고치고, 불러오거나 덮어쓸 수 있어요.</div>`;
}
function saveSheetHtml(a) {
    const pic = (a.char?.album || []).filter(e => e.kind === 'room' && e.file).sort((x, y) => y.created_at - x.created_at)[0];
    return `<h3>${pad(a.no || 0)}번 저장</h3>${pic ? `<img class="ah-full" src="${src(pic.file)}" alt="">` : ''}
        <div class="ah-dim">${esc(a.charName || '')} × ${esc(a.userName || '')} · ${saveStamp(a.saved_at)} · ${saveCount(a)}</div>
        <label>제목<input class="ah-in" data-scope="aname" data-key="${a.id}" value="${esc(a.name)}"></label>
        <label>메모<textarea class="ah-in" rows="2" data-scope="amemo" data-key="${a.id}">${esc(a.memo)}</textarea></label>
        <div class="ah-rowbtn">${btn('saveOver', '지금 상태로 덮어쓰기', 'ah-no', `data-id="${a.id}"`)}${btn('saveLoad', '불러오기', 'ah-yes', `data-id="${a.id}"`)}</div>
        <div class="ah-opt ah-warn" role="button" tabindex="0" data-act="saveDel" data-id="${a.id}">이 저장 지우기</div>`;
}
function folder() { const w = subj(); return 'AtHome-' + ((w?.isUser ? 'me-' : '') + (w?.name || 'char')).replace(/[\\/:*?"<>|]/g, '_'); }
const here = it => !it.removed_at;
/** 물건 찾기: 지금 집을 먼저 보고, 없으면 다른 쪽 집도 본다(일기·앨범은 두 집의 물건을 같이 다룬다) */
function findItem(_h, id) {
    for (const key of [st.who, st.who === 'user' ? 'char' : 'user']) {
        const hh = peekHouse(key);
        if (!hh) continue;
        for (const coll of Object.keys(COLLS)) { const it = hh[coll].find(x => x.id === id); if (it) return { it, coll, house: hh, owner: key }; }
    }
    return null;
}
function allHere(h) { return [...h.wardrobe, ...h.room, ...h.books].filter(here); }
/** 사람이 나오는 사진인가(예전의 '입은 모습' 포함). 방·물건 그림은 재료 그림 */
function isPeople(e) { return e.kind === 'outfit' || (e.kind === 'free' && !!e.gen && (e.gen.kind === 'face' || ['char', 'user', 'both'].includes(e.gen.cast))); }
function latestPeople(h, key) { return h.album.filter(e => e.status === 'done' && e.file && isPeople(e) && [key, 'both'].includes(whoOf(e))).sort((a, b) => b.created_at - a.created_at)[0] || null; }
function todayOutfit(h, d = today()) { return h.outfits.find(o => o.date === d) || null; }
function namesOf(h, ids) { return (ids || []).map(id => findItem(h, id)?.it?.name).filter(Boolean); }
function latest(h, kind, key = st.who) {
    return h.album.filter(e => e.kind === kind && whoOf(e) === key && e.status === 'done' && e.file).sort((a, b) => b.created_at - a.created_at)[0] || null;
}
/** 기준 사진: 누구 얼굴인지로 가른다 */
function faces(_h, key = st.who) {
    const book = peekHouse('char');
    return (book?.album || []).filter(e => e.reference && whoOf(e) === key && e.status === 'done' && e.file).sort((a, b) => b.created_at - a.created_at).slice(0, 4).map(e => e.file);
}
const KIND_EN = { outfit: 'outfit picture', room: 'room view', item: 'object picture', free: 'scene', upload: 'photo' };
/** 사진에 붙은 태그: 직접 적은 것이 있으면 그것, 없으면 들어간 물건 이름에서 만든다 */
function tagsOf(h, e) { return Array.isArray(e.tags) ? e.tags : namesOf(h, e.item_ids); }
/** AI가 읽는 한 줄: 무슨 사진인지 */
function tagLine(h, e) {
    const t = tagsOf(h, e);
    return `[${KIND_EN[e.kind] || 'picture'}, ${whoOf(e) === 'both' ? '{{char}} and {{user}} together' : whoOf(e) === 'user' ? '{{user}}' : '{{char}}'}${e.reference ? ', face reference' : ''}${e.favorite ? ', favourite' : ''}] ${e.caption || ''}${t.length ? ` | tags: ${t.join(', ')}` : ''}${e.desc ? ` | ${clip(e.desc, 200)}` : ''}`.trim();
}
function albumText(h, n = 5) {
    const list = h.album.filter(e => e.status === 'done' && e.file).sort((a, b) => b.created_at - a.created_at).slice(0, n);
    return list.length ? 'Pictures kept in the album (newest first):\n' + list.map(e => `- ${sday(e)} ${tagLine(h, e)}`).join('\n') : '';
}
function lastReply(h) {
    const all = [];
    for (const coll of ['meals', 'room', 'wardrobe', 'books', 'outfits']) {
        for (const x of h[coll]) if (x.reply) all.push({ x, coll });
    }
    all.sort((a, b) => (b.x.reply_at || 0) - (a.x.reply_at || 0));
    return all[0] || null;
}
function aboutOf(h, x, coll) {
    if (coll === 'meals') return clip(x.text, 30) || TYPES[typeOf(x)][0];
    if (coll === 'outfits') return '오늘 차림';
    return x.name;
}

/* ───────── 사진 저장 ───────── */
async function uploadB64(b64, format, name, quiet = false) {
    const done = quiet ? () => {} : working('사진을 올리는 중…');
    try {
        const r = await fetch('/api/images/upload', {
            method: 'POST', headers: ctx().getRequestHeaders(),
            body: JSON.stringify({ image: b64, format, ch_name: folder(), filename: name }),
        });
        if (!r.ok) throw new Error(`사진을 저장하지 못했어요 (${r.status}).`);
        return (await r.json()).path;
    } catch (e) { throw e instanceof TypeError ? new Error('사진을 저장하지 못했어요. 연결을 확인해 주세요.') : e; }
    finally { done(); }
}
function fileInUse(_h, p) {
    if (!p) return true;
    for (const h of [...Object.values(S.houses), ...(S.archive || []).flatMap(a => [a.char, a.user]).filter(Boolean)]) {   // 아카이브에 넣은 집도 같은 사진을 쓴다
        for (const coll of Object.keys(COLLS)) if ((h[coll] || []).some(x => x.image === p)) return true;
        if ((h.meals || []).some(m => m.photo === p || m.ref === p) || (h.album || []).some(e => e.file === p)) return true;
    }
    return false;
}
async function dropFile(h, p) {
    if (!p || fileInUse(h, p)) return;
    try { await fetch('/api/images/delete', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ path: p }) }); } catch { /* 남아도 무해 */ }
}
function readPhoto(file) {
    return new Promise((resolve, reject) => {
        const u = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const k = Math.min(1, 1280 / Math.max(img.width, img.height));
            const cv = document.createElement('canvas');
            cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            URL.revokeObjectURL(u);
            resolve(cv.toDataURL('image/jpeg', 0.88).split(',')[1]);
        };
        img.onerror = () => { URL.revokeObjectURL(u); reject(new Error('이 사진은 읽을 수 없어요')); };
        img.src = u;
    });
}
function pickPhoto() {
    return new Promise(resolve => {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*';
        // 아이폰(크롬·사파리)은 화면에 붙어 있지 않은 입력칸에서는 고른 사진을 알려 주지 않는다 → 열려 있는 창 안에 숨겨서 붙인다
        for (const [k, v] of Object.entries({ position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', opacity: '0', 'pointer-events': 'none', display: 'block' })) inp.style.setProperty(k, v, 'important');
        inp.setAttribute('aria-hidden', 'true'); inp.tabIndex = -1;
        let done = false;
        const finish = v => { if (done) return; done = true; setTimeout(() => inp.remove(), 0); resolve(v); };
        inp.addEventListener('change', async () => {
            const f = inp.files?.[0];
            if (!f) return finish(null);
            const done = working('사진을 읽는 중…');
            try { finish(await readPhoto(f)); } catch (e) { toast('error', e.message); finish(null); } finally { done(); }
        });
        inp.addEventListener('cancel', e => { e.stopPropagation(); finish(null); });   // 그냥 두면 창(dialog)까지 올라가서 실리태번이 창을 닫아 버린다
        for (const t of ['click', 'change', 'input', 'close']) inp.addEventListener(t, e => e.stopPropagation());
        ([...document.querySelectorAll('dialog[open]')].pop() || document.body).appendChild(inp);
        inp.click();
    });
}
function loadImage(url) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('그림을 열 수 없어요')); im.src = url; }); }
/** 참고 그림: 긴 변 1024, JPEG로 줄여서 보낸다(폰에서 메모리와 전송량을 아낀다) */
async function refDataUrl(p) {
    try {
        const im = await loadImage(src(p));
        const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
        return cv.toDataURL('image/jpeg', 0.88);
    } catch { return await toDataUrl(p); }
}
/** 뽑은 그림을 저장하기 전에 WebP로 바꾼다. 브라우저가 못 하면 원본 그대로 */
async function compact(img) {
    if (S.saveFormat !== 'webp') return img;
    try {
        const im = await loadImage(`data:image/${img.format === 'jpg' ? 'jpeg' : img.format};base64,${img.b64}`);
        const cv = document.createElement('canvas');
        cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        cv.getContext('2d').drawImage(im, 0, 0);
        const u = cv.toDataURL('image/webp', 0.92);
        if (!u.startsWith('data:image/webp')) return img;
        const b64 = u.split(',')[1];
        return b64.length < img.b64.length ? { b64, format: 'webp' } : img;
    } catch { return img; }
}
async function toDataUrl(p) {
    const blob = await (await fetch(src(p))).blob();
    return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
}

/* ───────── 모델 호출 (한마디) ───────── */
/** kind: 'talk' = 캐릭터의 말(한마디·한 줄), 'work' = 판단·작성(이미지 프롬프트·처음 살림·채팅에서 가져오기·기준 얼굴) */
async function callModel(sys, prompt, max, kind = 'talk') {
    const c = ctx();
    const CM = c.ConnectionManagerRequestService;
    const profile = kind === 'work' && S.profileWork !== '__same' ? S.profileWork : S.profileId;
    if (profile && CM) {
        try {
            const res = await CM.sendRequest(profile, [{ role: 'system', content: sys }, { role: 'user', content: prompt }], max,
                { stream: false, extractData: true, includePreset: true, includeInstruct: true });
            return res?.content ?? '';
        } catch (e) { console.warn('[Snap Diary] 연결 프로필 호출 실패, 지금 연결로 다시 시도', e); }
    }
    return await c.generateRaw({ systemPrompt: sys, prompt, responseLength: max, trimNames: false });
}
function cleanLine(text, name, max = 400) {
    let t = String(text ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').trim();
    t = t.replace(/^```[a-z]*\n?|```$/g, '').trim();
    if (name && t.toLowerCase().startsWith(name.toLowerCase() + ':')) t = t.slice(name.length + 1).trim();
    t = t.replace(/^["“'「]+|["”'」]+$/g, '').trim();
    return clip(t, max);
}
async function sheetOfChar() {
    const c = ctx();
    try { await c.unshallowCharacter?.(c.characterId); } catch { /* 얕은 카드 그대로 */ }
    const f = c.getCharacterCardFields({ chid: c.characterId }) || {};
    return [
        '<character_sheet>', clip(f.description, 6000), clip(f.personality, 1500), f.scenario ? `Scenario: ${clip(f.scenario, 1500)}` : '', '</character_sheet>',
        f.persona ? `<user_persona>\n${clip(f.persona, 2000)}\n</user_persona>` : '',
    ].filter(Boolean).join('\n');
}
function langLine() { return S.remarkLang === 'en' ? 'Write in English.' : 'Write in Korean.'; }
async function askRemark(coll, id) {
    if (!S.remark || (st.who === 'user' && coll !== 'meals')) return;   // 내 집의 물건에는 한마디가 없다. 한 끼는 일기라서 남긴다
    const h = house(); const ch = charWho();
    if (!h || !ch) return;
    const x = h[coll].find(v => v.id === id);
    if (!x) return;
    let event;
    if (coll === 'meals') event = `${{ both: 'You and {{user}} did this together today', user: '{{user}} wrote in the diary you share what they did today, on their own', char: 'This is what you did today, written in the diary you share with {{user}}' }[whoMeal(x)]} (${TYPES[typeOf(x)][1]}): ${x.text || '(only a photo, no description)'}`;
    else if (coll === 'outfits') event = `Today you are wearing what {{user}} picked out from your wardrobe: ${namesOf(h, x.item_ids).join(', ')}${x.note ? ` (${x.note})` : ''}`;
    else if (coll === 'books') event = `{{user}} gave you something to keep at home: ${x.name}${x.author ? ` by ${x.author}` : ''}${x.note ? ` (${x.note})` : ''}`;
    else event = `{{user}} brought something new into your ${coll === 'wardrobe' ? 'wardrobe' : 'room'}: ${x.name}${x.note ? ` (${x.note})` : ''}${x.spot ? `, placed: ${x.spot}` : ''}`;
    const c = ctx();
    const sys = c.substituteParams(`You are {{char}}. Stay fully in character.\n${await sheetOfChar()}`);
    const prompt = c.substituteParams([
        `<event>\n${event}\n</event>`,
        `<home>\n${stateText(h, false)}\n</home>`,
        '<request>',
        'Write ONE short remark (two sentences at most) that {{char}} would say about this, in {{char}}\'s own voice.',
        'It is a reaction, not a question: do not question or press {{user}}. No narration, no actions, no quotation marks, no name prefix.',
        'If {{user}} is addressed, write {{user}} literally.',
        langLine(),
        '</request>',
    ].join('\n'));
    st.busy.add(id); render();
    try {
        const line = cleanLine(await callModel(sys, prompt, 300), ch.name);
        if (line) { x.reply = line; x.reply_at = Date.now(); save(); }
        else toast('warning', '한마디가 비어서 왔어요. 추론 모델이면 답 길이를 늘려 보세요.');
    } catch (e) {
        console.error('[Snap Diary]', e);
        toast('warning', '한마디를 받지 못했어요. 모델 연결을 확인해 주세요.');
    } finally { st.busy.delete(id); render(); refreshSheet(); }
}
async function askDayLine(date) {
    const h = house(); const ch = charWho();
    if (!h || !ch) return;
    const lines = dayEvents(h, date).map(e => '- ' + e.en);
    const day = h.days.find(d => d.date === date);
    if (day?.note) lines.push(`- {{user}} wrote a note for the day: ${day.note}`);
    if (!lines.length) return toast('info', '이 날은 아직 남은 기록이 없어요.');
    const c = ctx();
    const sys = c.substituteParams(`You are {{char}}. Stay fully in character.\n${await sheetOfChar()}`);
    const prompt = c.substituteParams([
        `<day date="${date}">\n${lines.join('\n')}\n</day>`,
        '<request>',
        'Write ONE short diary line (two sentences at most) that {{char}} would jot down about this day at home, first person, in {{char}}\'s own voice.',
        'No narration, no quotation marks, no name prefix, no date. If {{user}} is mentioned, write {{user}} literally.',
        langLine(),
        '</request>',
    ].join('\n'));
    st.busy.add('day:' + date); render();
    try {
        const line = cleanLine(await callModel(sys, prompt, 300), ch.name);
        if (line) { dayRec(h, date).char = line; save(); }
        else toast('warning', '한 줄이 비어서 왔어요.');
    } catch (e) { console.error('[Snap Diary]', e); toast('warning', '한 줄을 받지 못했어요. 모델 연결을 확인해 주세요.'); }
    finally { st.busy.delete('day:' + date); render(); }
}

/* ───────── 처음 살림 ───────── */
function parseJson(text) {
    const t = String(text ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('JSON이 없어요');
    return JSON.parse(t.slice(a, b + 1));
}
async function seedHouse() {
    const h = house(); const ch = subj(); const key = houseKey();
    if (!h || !ch || st.seeding.has(key)) return;
    st.seeding.add(key); st.seedFailed.delete(key); render();
    try {
        const c = ctx();
        const lang = S.remarkLang === 'en' ? 'English' : 'Korean';
        const sys = 'You decide what a fictional character already has at home, strictly from the character sheet. Output one JSON object and nothing else.';
        const prompt = c.substituteParams([
            await sheetOfChar(),
            '<request>',
            ch.isUser ? 'List what is already in {{user}}\'s own home: exactly 3 pieces of furniture or fixtures in the room, and exactly 3 small personal belongings.' : 'List what is already in {{char}}\'s home before {{user}} brings anything: exactly 3 pieces of furniture or fixtures in the room, and exactly 3 small personal belongings.',
            ch.isUser ? 'Everything must fit <user_persona> and the world of the character sheet: setting and era, means, occupation, habits, taste. Ordinary, specific, lived-in things.' : 'Everything must fit the character sheet: setting and era, means, occupation, habits, taste. Ordinary, specific, lived-in things; nothing {{char}} could not plausibly own.',
            'JSON shape: {"place": "one line in English describing what kind of home this is", "room": [{"name": "", "category": "가구|가전|소품|주방|기타", "spot": "where it stands", "note": "colour, condition, short"}], "things": [{"name": "", "category": "책|잡화|전자기기|취미|먹을 것|기타", "note": "short"}]}',
            `Write name, spot and note in ${lang}, each short. Use the category values exactly as given.`,
            '</request>',
        ].join('\n'));
        const data = parseJson(await callModel(c.substituteParams(sys), prompt, 700, 'work'));
        const mk = (x, coll) => ({ id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, name: clip(x.name, 80), category: COLLS[coll].cats.includes(x.category) ? x.category : '기타', note: clip(x.note, 300), image: null, removed_at: null, reply: null, reply_at: null, seed: true, ...(coll === 'room' ? { spot: clip(x.spot, 60) } : {}) });
        const room = (Array.isArray(data.room) ? data.room : []).filter(x => x?.name).slice(0, 3).map(x => mk(x, 'room'));
        const things = (Array.isArray(data.things) ? data.things : []).filter(x => x?.name).slice(0, 3).map(x => mk(x, 'books'));
        if (!room.length && !things.length) throw new Error('목록이 비어 있어요');
        h.room.push(...room); h.books.push(...things);
        if (!h.settings.place && data.place) h.settings.place = clip(data.place, 400);
        h.seeded = true; save();
        toast('success', `${ch.name}의 집에 원래 있던 것 ${room.length + things.length}가지를 채웠어요.`);
    } catch (e) {
        console.warn('[Snap Diary] 처음 살림 채우기 실패', e);
        st.seedFailed.add(key);
    } finally { st.seeding.delete(key); render(); }
}

/* ───────── 롤플에 집 상태 알려주기 ───────── */
function describe(it) { return it.name + (it.note ? ` (${it.note})` : '') + (it.spot ? ` [${it.spot}]` : ''); }
function stateText(h, withMeals = true) {
    const out = [];
    if (h.settings.place) out.push(`Home: ${h.settings.place}`);
    const room = h.room.filter(here), ward = h.wardrobe.filter(here), books = h.books.filter(here);
    out.push('Room: ' + (room.length ? room.slice(-40).map(describe).join('; ') : 'almost empty'));
    if (ward.length) out.push('Wardrobe: ' + ward.slice(-40).map(describe).join('; '));
    const o = todayOutfit(h);
    if (o && namesOf(h, o.item_ids).length) out.push('Wearing today: ' + namesOf(h, o.item_ids).join(', ') + (o.note ? ` (${o.note})` : ''));
    if (books.length) out.push('Belongings: ' + books.slice(-40).map(b => describe(b) + (b.author ? ` by ${b.author}` : '')).join('; '));
    if (withMeals && albumText(h, 3)) out.push(albumText(h, 3));
    if (withMeals) {
        const meals = h.meals.filter(m => Date.now() - m.created_at < 3 * 864e5).slice(-3);
        if (meals.length) out.push('Recent entries in the shared diary: ' + meals.map(m => `${sday(m)} ${{ both: '{{char}} and {{user}} together', user: '{{user}}', char: '{{char}}' }[whoMeal(m)]} (${TYPES[typeOf(m)][1]}): ${m.text || 'a photo'}`).join('; '));
        const marks = datesOn(h, today());
        if (marks.length) out.push('Today is: ' + marks.map(m => m.label).join(', '));
    }
    return out.join('\n');
}
function refreshPrompt() {
    const c = ctx();
    let text = '';
    const ch = curChar();
    if (S.inject && ch) {
        const full = h => h && (h.room?.length || h.wardrobe?.length || h.books?.length || h.meals?.length || h.settings?.place);
        const hc = peekHouse('char');
        if (full(hc)) text = '[Snap Diary: {{char}}\'s home as it is right now, furnished by {{user}}. Background knowledge only. {{char}} lives with these things and may bring them up when it fits naturally; never list them unprompted.]\n' + stateText(hc);
        const hu = peekHouse('user');
        if (full(hu)) text += (text ? '\n' : '') + '[Snap Diary: {{user}}\'s own home as it is right now. Background knowledge only; {{char}} knows it only as far as the story has shown it.]\n' + stateText(hu, false);
        text = c.substituteParams(text);
    }
    c.setExtensionPrompt(PROMPT_KEY, text, 1, Number(S.injectDepth) || 0, false, 0);
}

/* ───────── 그림 뽑기 ───────── */
function buildJob(h, o) {
    const ch = subj();
    const name = ch?.name || 'the character';
    const { look, place } = h.settings;
    const style = styleText(h);
    const fc = faces(h);
    const note = clip(o.note, 500);
    const sentence = x => /[.!?。]$/.test(x) ? x : x + '.';
    const join = list => list.filter(Boolean).map(x => sentence(String(x).trim())).join(' ');
    // 참고 그림은 [파일, 무엇인지] 쌍으로 모으고, 프롬프트에 순서대로 무엇인지 적어 준다
    const refList = [];
    const addRef = (file, label) => { if (refsOk() && file && refList.length < 14 && !refList.some(r => r[0] === file)) refList.push([file, label]); };
    const refLine = () => refList.length ? `Attached images, in order: ${refList.map((r, n) => `(${n + 1}) ${r[1]}`).join('; ')}` : '';
    const EXACT = 'Reproduce every attached item exactly as photographed, with the same design, colour and material';
    const ONLY = 'Show only what is listed; do not add other furniture, objects or decorations';
    let kind = o.kind, fixed = [], body = '', task = '', ids = [], caption = '', size = SIZES[kind]?.[0], aspect = SIZES[kind]?.[1];
    if (o.kind === 'face') kind = 'face';
    let who = st.who, tagNames = kind === 'outfit' ? [name] : [];
    const nai = S.provider === 'nai';
    const natural = S.styleMode === 'natural' && !nai;
    let peopleN = 0, faceRefs = 0, fullBody = false, shot = null;
    if (kind === 'face') {
        // 기준 사진이 없을 때: 시트만 읽고 증명사진처럼 한 장. 참고 그림은 보내지 않는다
        size = '1024x1024'; aspect = '1:1';
        fixed = [S.fixed.face];
        body = join([`${name}${look ? ', ' + look : ''}`]);
        task = `Describe only how {{char}} looks for an ID photo, faithful to the character sheet${look ? ` and to this note: ${look}` : ''}: apparent age, face shape, eyes, brows, nose, lips, skin tone, hair colour and style, any marks or tattoos visible on the face or neck, and what little clothing shows at the collar. Describe {{char}} as breathtakingly, unrealistically gorgeous, the most beautiful or handsome version of this character that could exist (beyond top idol, leading-actor or supermodel level), and spend most of the description on what makes the face so striking, while keeping every trait the sheet gives; never describe ordinary, plain or flawed features the sheet does not state. No background, no pose, no story.`;
        caption = `${name} 기준 얼굴`;
        tagNames = [name, '얼굴'];
    } else if (kind === 'outfit') {
        const items = h.wardrobe.filter(it => (o.item_ids || []).includes(it.id) && here(it));
        if (!items.length) throw new Error('입힐 옷을 하나 이상 골라 주세요');
        ids = items.map(it => it.id);
        fc.forEach(f => addRef(f, `reference photo of ${name}: keep the face and build identical`));
        items.forEach(it => addRef(it.image, `the garment "${it.name}"`));
        const withPhoto = items.some(it => it.image);
        fixed = [natural ? 'One person, the whole figure from head to shoes inside the frame' : S.fixed.outfit, refLine(), withPhoto ? EXACT : '', 'The person wears only the listed clothes'];
        peopleN = 1; faceRefs = fc.length;
        body = join([`${name}${look ? ', ' + look : ''}`, `Wearing: ${items.map(describe).join(', ')}`, note || `Standing relaxed at home${place ? ` (${place})` : ''}`]);
        task = `Describe {{char}} as one person, looks faithful to the character sheet${look ? ` and to this note from {{user}}: ${look}` : ''}. {{char}} wears exactly these clothes, described the way {{user}} wrote them, and no other garments or accessories: ${items.map(describe).join(', ')}. ${note ? `Scene asked for: ${note}` : 'Caught in the middle of something ordinary at home (not posing, not looking stiffly at the camera); keep the background simple and real.'}`;
        caption = items.map(it => it.name).join(', ');
    } else if (kind === 'room') {
        const items = h.room.filter(here);
        ids = items.map(it => it.id);
        const prev = h.settings.roomKeep && !o.fresh ? latest(h, 'room') : null;
        if (prev) addRef(prev.file, 'the room so far: keep its layout, camera angle and mood, and change only what differs from the list');
        items.forEach(it => addRef(it.image, `"${it.name}"${it.spot ? ` (${it.spot})` : ''}`));
        const withPhoto = items.some(it => it.image);
        size = h.settings.roomSize in ROOM_SIZES ? h.settings.roomSize : '1536x1024';
        aspect = ROOM_SIZES[size][1];
        fixed = [(VIEWS[h.settings.roomView] || VIEWS.wide)[1], h.settings.roomNote, 'No people', refLine(), withPhoto ? EXACT : '', ONLY];
        const list = items.length ? `In the room: ${items.map(describe).join('; ')}` : 'The room is almost empty';
        body = join([`Interior of ${name}'s home${place ? ': ' + place : ''}`, list, note]);
        task = `Describe the interior of {{char}}'s home${place ? ` (${place})` : ''} with no people in it. ${items.length ? `It contains exactly these things, each at its stated spot, described the way {{user}} wrote them: ${items.map(describe).join('; ')}.` : 'It is almost empty.'} Lay them out plainly. For everything else mention only bare surroundings (walls, floor, window, light) that suit the home note.${note ? ` Also asked for: ${note}` : ''}`;
        caption = '방';
    } else if (kind === 'item') {
        const f = findItem(h, (o.item_ids || [])[0]);
        if (!f) throw new Error('어떤 물건인지 알 수 없어요');
        ids = [f.it.id];
        const what = `${f.it.name}${f.it.author ? ` by ${f.it.author}` : ''}${f.it.note ? ` (${f.it.note})` : ''}`;
        addRef(f.it.image, `the current photo of "${f.it.name}": redraw this same object`);
        fixed = [S.fixed.item, refLine(), f.it.image ? EXACT : '', 'Only this one object'];
        body = join([`A single object: ${what}`, note]);
        task = `Describe this single object exactly as {{user}} described it, adding only what is needed to picture it clearly: ${what}. Only the object itself, no people, no room, no extra props.${note ? ` Also asked for: ${note}` : ''}`;
        caption = f.it.name;
    } else {
        kind = 'free';
        if (!note && (o.base_id || !['char', 'user', 'both'].includes(o.cast))) throw new Error('어떤 그림인지 적어 주세요');
        const base = h.album.find(e => e.id === o.base_id);
        if (base) {
            if (!base.file) throw new Error('바탕이 될 그림이 없어요');
            const bk = ['outfit', 'room'].includes(base.kind) ? base.kind : 'free';
            const sz = SIZES[base.kind] || [o.size in FREE_SIZES ? o.size : '1024x1024', FREE_SIZES[o.size]?.[1] || '1:1'];
            return { kind: bk, who: whoOf(base), tagNames: [], prompt: clip(o.prompt, 8000) || `Using the attached image as the base, keep everything else the same and change only this: ${note}`, refs: [base.file], size: sz[0], aspect: sz[1], caption: clip(base.caption, 60), item_ids: [...(base.item_ids || [])] };
        }
        // 누가 나오나: 캐릭터 / 나 / 둘 다 / 사람 없이
        const cast = ['char', 'user', 'both'].includes(o.cast) ? o.cast : 'none';
        const keys = cast === 'both' ? ['char', 'user'] : cast === 'none' ? [] : [cast];
        const maxFace = keys.length > 1 ? 2 : 4, maxClothes = keys.length > 1 ? 4 : 6;   // 둘이면 참고 사진을 나눠 쓴다
        const people = keys.map(k => {
            const w = k === 'user' ? userWho() : charWho(); const hh = peekHouse(k);
            const fs = faces(null, k).slice(0, maxFace);
            fs.forEach(f => addRef(f, `reference photo of ${w.name}: same face and build (identity only, not the pose or the gaze)`));
            const wearIds = o.wear?.[k] || (hh ? todayOutfit(hh)?.item_ids : null) || [];   // 고른 옷이 없으면 오늘 차림
            const clothes = hh ? hh.wardrobe.filter(it => wearIds.includes(it.id) && here(it)) : [];
            clothes.slice(0, maxClothes).forEach(it => addRef(it.image, `"${it.name}", worn by ${w.name}`));
            return { w, k, clothes, look: hh?.settings.look || '', hasFace: fs.length > 0 };
        });
        who = cast === 'none' ? st.who : cast;
        peopleN = people.length; faceRefs = people.filter(p2 => p2.hasFace).length;
        tagNames = people.map(p2 => p2.w.name);
        if (o.extra) addRef(o.extra, 'photo attached to this diary entry: use it for the place, the food or the things it shows');
        // 어디서: 고른 집의 방을 배경으로
        let setting = '', settingTask = '';
        if (o.place === 'char' || o.place === 'user') {
            const hp = peekHouse(o.place); const pw = o.place === 'user' ? userWho() : charWho();
            const roomPic = hp && hp.settings.roomKeep && !o.fresh ? latest(h, 'room', o.place) : null;   // 이전에 뽑은 방 그림은 '이어 그리기'를 켰을 때만 참고로 쓴다
            if (roomPic) addRef(roomPic.file, `the setting: ${pw.name}'s room, keep its layout and mood`);
            const things = hp ? hp.room.filter(here) : [];
            setting = `Setting: ${pw.name}'s home${hp?.settings.place ? ` (${hp.settings.place})` : ''}${things.length ? `, with ${things.map(describe).join('; ')}` : ''}`;
            settingTask = ` It takes place in ${pw.token}'s home${hp?.settings.place ? ` (${hp.settings.place})` : ''}${things.length ? `, which contains: ${things.map(describe).join('; ')}` : ''}.`;
        }
        // 고른 물건·옷·가구의 사진을 참고로 붙인다
        const picked = (o.item_ids || []).map(id => findItem(h, id)?.it).filter(Boolean);
        ids = picked.map(it => it.id);
        picked.forEach(it => addRef(it.image, `"${it.name}"`));
        const itemPhotos = !!o.extra || picked.some(it => it.image) || people.some(p2 => p2.clothes.some(it => it.image));
        fullBody = o.frame === 'full' && people.length > 0;
        shot = people.length ? [any(SHOT_GAZE[people.length]), any(fullBody ? SHOT_FULL : SHOT_FRAME)] : null;
        fixed = [people.length ? `Exactly ${people.length === 2 ? 'two people' : 'one person'} in the picture` : '',
            fullBody ? (people.length === 2 ? 'Both people shown full length, from head to shoes inside the frame' : natural ? 'The whole figure from head to shoes inside the frame' : S.fixed.outfit) : '',
            people.length ? S.fixed.candid : '', shot ? `Direction for this shot (the scene asked for wins if it says otherwise): ${shot[0][0]}; ${shot[1][0]}` : '', refLine(), itemPhotos ? EXACT : '', people.some(p2 => p2.clothes.length) ? 'Each person wears only the clothes listed for them' : ''];
        const scene = note || (people.length ? 'Caught in the middle of something ordinary, not posing' : '');
        const things = picked.length ? `Things that appear: ${picked.map(describe).join('; ')}` : '';
        body = join([...people.map(p2 => `${p2.w.name}${p2.look ? ', ' + p2.look : ''}${p2.clothes.length ? `, wearing ${p2.clothes.map(describe).join(', ')}` : ''}`), scene, setting, things]);
        task = (note ? `The request is: "${note}". Turn it into a concrete visual description, staying close to what was asked.` : 'No particular scene was asked for: show them caught in the middle of something ordinary (not posing, not looking stiffly at the camera), and keep the background simple and real.')
            + (people.length ? ` It shows ${people.map(p2 => p2.w.token).join(' and ')}${people.length === 2 ? ' together, as two distinct people' : ''}.` : ' No people.')
            + people.map(p2 => ` ${p2.w.token} looks as described in ${p2.k === 'user' ? '<user_persona>' : 'the character sheet'}${p2.look ? ` (note: ${p2.look})` : ''}${p2.clothes.length ? ` and wears exactly: ${p2.clothes.map(describe).join(', ')}` : ''}.`).join('')
            + (people.length ? ' Write it as a candid moment, not a posed portrait. Where each person looks follows the direction for this shot in the fixed part, unless the request says otherwise; say where each person is looking and what their hands and body are doing.' : '')
            + settingTask
            + (picked.length ? ` These things must appear, described the way {{user}} wrote them: ${picked.map(describe).join('; ')}.` : '');
        caption = clip(note || people.flatMap(p2 => p2.clothes.map(it => it.name)).join(', ') || tagNames.join(', '), 60);
        size = o.size in FREE_SIZES ? o.size : '1024x1024';
        aspect = FREE_SIZES[size][1];
    }
    if (ch?.isUser && task && kind !== 'free') task = task.replaceAll('{{char}}', '{{user}}') + ' The subject and owner of this home is {{user}}: take looks and taste from <user_persona>, not from the character sheet.';
    let fixedText = join([...fixed, S.fixed.quality, kind === 'face' && S.styleMode === 'natural' ? 'Ultra-glamorous beauty campaign portrait, heavily retouched to flawless perfection, idealized far beyond documentary realism' : style]);
    let tail = '', wrap = '';
    if (natural && peopleN) {                           // 기본 그림체의 인물 그림: 숨긴 문장으로 앞뒤를 감싼다
        fixedText = [TOKENS.a, faceRefs ? TOKENS.b : '', join([...fixed, h.settings.style])].filter(Boolean).join(' ');
        tail = TOKENS.c;
    }
    if (S.styleMode === 'manual' && SLOT.test(S.styleManual) && !nai) wrap = S.styleManual;   // 직접 쓴 틀에 {{묘사}} 자리가 있으면 거기에 끼운다
    if (nai) {                                          // NovelAI: 문장 대신 태그
        const frame = kind === 'face' ? 'solo, portrait, upper body, looking at viewer, straight-on, white background, simple background, extremely beautiful, gorgeous, perfect face, flawless skin, idol, supermodel, detailed beautiful eyes, long eyelashes, sharp jawline, glowing skin, masterpiece portrait' : kind === 'outfit' ? 'solo, full body, standing' : kind === 'room' ? `no humans, scenery, indoors, interior, ${{ wide: 'wide shot', corner: 'from above, high angle', iso: 'isometric, diorama', top: 'from above, top-down', front: 'straight-on, flat composition', window: 'window, backlighting' }[h.settings.roomView] || 'wide shot'}` : kind === 'item' ? 'no humans, still life, simple background, object focus' : (peopleN === 2 ? '2people' : peopleN === 1 ? 'solo' : 'no humans') + (peopleN ? `, candid, ${shot ? shot[0][1] + ', ' + shot[1][1] : 'looking away'}` : '') + (fullBody ? ', full body' : '');
        fixedText = [frame, kind === 'room' ? h.settings.roomNote : '', S.naiQuality, S.styleMode === 'manual' ? S.styleManual : '', h.settings.style].filter(Boolean).join(', ');
        if (task) task += ' Write the answer as comma-separated Danbooru-style tags in lowercase English (appearance, clothing, pose, setting, lighting), not sentences; at most 60 tags.';
        body = body.replace(/\. /g, ', ').replace(/\.$/, '');
        const map = { '1024x1536': '832x1216', '1536x1024': '1216x832', '1024x1024': '1024x1024' };
        size = map[size] || '1024x1024';
    }
    if (o.again && kind !== 'face' && kind !== 'item') {  // 다시 뽑기: 지난번과 다르게
        const take = kind === 'room' && !nai ? `This is a new take of the same room, ${any(ROOM_TAKES)} (anything stated earlier wins)` : '';
        if (take) fixedText = `${fixedText} ${take}.`;
        if (task) task += ` This is a new take of a picture that was made before. Do not repeat it: keep every listed thing, person and garment, but choose a clearly different ${kind === 'room' ? 'arrangement, light and time of day' : 'moment, pose, light and corner of the setting'}.${o.again.prev ? ` The previous description was: "${clip(o.again.prev, 700)}"` : ''}`;
    }
    if (kind === 'face') kind = 'free';                  // 앨범에는 자유 그림으로 들어간다(만든 방법은 gen에 남는다)
    return { kind, who, tagNames, tail, wrap, nai, fixed: fixedText, body, task, prompt: clip(o.prompt, 8000) || null, refs: refList.map(r => r[0]), size, aspect, caption, item_ids: ids };
}
/** 고정 프롬프트(시점·화질) + 내용(모델이 쓴 것 또는 기본 문장) */
function refsOk() { return S.provider === 'openai' || S.provider === 'gemini' || (S.provider === 'compat' && S.compatEdits); }
function composePrompt(job, body) {
    const core = [job.fixed, body, job.tail].filter(Boolean).join(job.nai ? ', ' : ' ');
    return job.wrap ? job.wrap.replace(SLOT, core) : core;
}
/** 메인 모델(또는 고른 연결 프로필)이 캐릭터 시트·페르소나·집 상태를 읽고 내용 부분을 쓴다 */
async function writeBody(h, job) {
    const c = ctx();
    const sys = [
        'You write the descriptive part of a prompt for an image generation model.',
        'Read the character sheet, the user persona, the home notes and the recent chat, then describe only what should be visible: the subject\'s looks, clothing, pose and expression, the setting, props, materials, light, mood.',
        'Stay faithful to the character sheet for appearance. Keep it tasteful and non-explicit.',
        'The things {{user}} put into the home are the subject. Describe only the things listed in the request, the way {{user}} described them. Do not invent extra furniture, props, decorations, clothes, people or story details. For anything unlisted, keep to plain neutral surroundings.',
        'Things that have an attached photo only need to be named and placed: the photo defines how they look.',
        'The camera angle, framing, image quality and art style are fixed elsewhere: do not write about them.',
        'Output only the description, in English, as one paragraph of at most 120 words. No preface, no quotation marks, no lists.',
    ].join('\n');
    const recent = S.writerChat ? (c.chat || []).filter(m => !m.is_system && m.mes).slice(-6).map(m => `${m.is_user ? '{{user}}' : '{{char}}'}: ${clip(String(m.mes).replace(/<[^>]+>/g, ' '), 600)}`).join('\n') : '';
    const prompt = [
        await sheetOfChar(),
        `<home>\n${stateText(h, false)}${h.settings.look ? `\nLooks note from {{user}}: ${h.settings.look}` : ''}${albumText(h) ? '\n' + albumText(h) : ''}\n</home>`,
        recent ? `<recent_chat>\n${recent}\n</recent_chat>` : '',
        `<fixed_part_already_decided>\n${job.fixed}\n</fixed_part_already_decided>`,
        `<request>\n${job.task}\n</request>`,
    ].filter(Boolean).join('\n');
    const out = cleanLine(await callModel(c.substituteParams(sys), c.substituteParams(prompt), 500, 'work'), '', 1500);
    if (!out) throw new Error('모델이 빈 답을 보냈어요');
    return clip(out, 1500);
}
async function finalPrompt(h, job) {
    if (job.prompt) return job.prompt;                 // 직접 고친 프롬프트나 고쳐 뽑기는 그대로
    if (S.writer && job.task) {
        try { job.written = await writeBody(h, job); return composePrompt(job, job.written); }
        catch (e) { console.warn('[Snap Diary] 이미지 프롬프트 쓰기 실패', e); toast('warning', '모델이 프롬프트를 쓰지 못해서 기본 문장으로 뽑아요.'); }
    }
    return composePrompt(job, job.body);
}
async function apiError(r) {
    let msg = `HTTP ${r.status}`;
    try { const j = await r.json(); const m = j?.error?.message; if (m) msg += ': ' + m; } catch { /* 본문 없음 */ }
    return new Error(msg);
}
async function callImageApi(job0) {
    const job = { ...job0, prompt: expandHidden(job0.prompt) };   // 숨긴 기본 문장은 여기서만 풀린다
    const refs = [];
    for (const p of job.refs) { try { refs.push(await refDataUrl(p)); } catch { /* 빠진 참고 그림은 건너뜀 */ } }
    if (S.provider === 'gemini') {
        if (!S.geminiKey) throw new Error('Gemini API 키가 없어요. 설정 탭에서 넣어 주세요.');
        const parts = [{ text: job.prompt }, ...refs.map(u => ({ inline_data: { mime_type: u.slice(5, u.indexOf(';')), data: u.split(',')[1] } }))];
        const send = cfg => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(S.geminiModel)}:generateContent`, {
            method: 'POST', signal: job.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': S.geminiKey },
            body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], ...cfg } }),
        });
        let r = await send({ responseFormat: { image: { aspectRatio: job.aspect } } });
        if (r.status === 400) r = await send({ imageConfig: { aspectRatio: job.aspect } });   // 예전 요청 모양
        if (!r.ok) throw await apiError(r);
        const j = await r.json();
        for (const p of j?.candidates?.[0]?.content?.parts || []) {
            const d = p.inlineData || p.inline_data;
            if (d?.data) return { b64: d.data, format: /jpe?g/.test(d.mimeType || d.mime_type || '') ? 'jpg' : 'png' };
        }
        throw new Error(j?.promptFeedback?.blockReason ? `그림이 막혔어요 (${j.promptFeedback.blockReason})` : '이미지 API가 그림을 돌려주지 않았어요');
    }
    if (S.provider === 'nai') {
        // 실리태번 서버가 대신 보내 준다: API 연결에 넣어 둔 NovelAI 키를 쓴다
        const [w, hh] = job.size.split('x').map(Number);
        const r = await fetch('/api/novelai/generate-image', { method: 'POST', signal: job.signal, headers: ctx().getRequestHeaders(), body: JSON.stringify({ prompt: job.prompt, model: S.naiModel, sampler: 'k_euler_ancestral', scheduler: 'karras', steps: Math.min(50, Math.max(1, Number(S.naiSteps) || 28)), scale: Number(S.naiScale) || 5, width: w, height: hh, negative_prompt: S.naiNegative || '' }) });
        if (r.status === 400) throw new Error('실리태번에 NovelAI 키가 없어요. 실리태번의 API 연결(NovelAI)에 키를 먼저 넣어 주세요.');
        if (!r.ok) throw new Error(`NovelAI가 그림을 주지 않았어요 (${r.status}). 구독 상태와 모델, 그림 크기를 확인해 주세요.`);
        const b64 = (await r.text()).trim();
        if (!b64) throw new Error('NovelAI가 빈 답을 보냈어요');
        return { b64, format: 'png' };
    }
    if (S.provider === 'st') {
        // 실리태번의 이미지 생성 확장에 맡긴다: NovelAI, ComfyUI, Stability 등 거기서 고른 곳으로 그려진다
        const [w, hh] = job.size.split('x').map(Number);
        const r = await ctx().executeSlashCommandsWithOptions(`/imagine quiet=true width=${w} height=${hh} ${job.prompt.replace(/[|{}]/g, ' ')}`, { handleExecutionErrors: false, handleParserErrors: false });
        const url = String(r?.pipe || '').trim();
        if (!url) throw new Error('실리태번 이미지 생성 확장이 그림을 주지 않았어요. 확장 탭의 Image Generation 설정을 확인해 주세요.');
        return { path: url.startsWith('/') ? url : '/' + url };
    }
    if (S.provider === 'compat') {
        if (!S.compatBase) throw new Error('API 주소가 없어요. 설정 탭에서 넣어 주세요.');
        const headers = { 'Content-Type': 'application/json' };
        if (S.compatKey) headers.Authorization = 'Bearer ' + S.compatKey;
        const base = S.compatBase.replace(/\/+$/, '');
        const send = extra => fetch(`${base}/images/${refs.length ? 'edits' : 'generations'}`, { method: 'POST', signal: job.signal, headers, body: JSON.stringify({ model: S.compatModel, prompt: job.prompt, n: 1, ...(refs.length ? { images: refs.map(u => ({ image_url: u })) } : {}), ...extra }) });
        let r = await send({ size: job.size, response_format: 'b64_json' });
        if (r.status === 400 || r.status === 422) r = await send({ size: job.size });   // response_format을 모르는 곳
        if (r.status === 400 || r.status === 422) r = await send({});                   // size를 모르는 곳
        if (!r.ok) throw await apiError(r);
        const item = (await r.json())?.data?.[0] || {};
        if (item.b64_json) return { b64: item.b64_json, format: 'png' };
        if (item.url) {
            try { const u = await toDataUrl(item.url); return { b64: u.split(',')[1], format: /jpe?g/.test(u.slice(0, 30)) ? 'jpg' : /webp/.test(u.slice(0, 30)) ? 'webp' : 'png' }; }
            catch { throw new Error('그림 주소는 받았지만 브라우저가 읽지 못했어요(이 서비스가 주소로만 돌려줌).'); }
        }
        throw new Error('이미지 API가 그림을 돌려주지 않았어요');
    }
    if (!S.openaiKey) throw new Error('OpenAI API 키가 없어요. 설정 탭에서 넣어 주세요.');
    const body = { model: S.openaiModel, prompt: job.prompt, size: job.size, quality: S.quality, n: 1 };
    if (refs.length) body.images = refs.map(u => ({ image_url: u }));
    const r = await fetch(`${S.openaiBase.replace(/\/+$/, '')}/images/${refs.length ? 'edits' : 'generations'}`, {
        method: 'POST', signal: job.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.openaiKey }, body: JSON.stringify(body),
    });
    if (!r.ok) throw await apiError(r);
    const item = (await r.json())?.data?.[0] || {};
    if (item.b64_json) return { b64: item.b64_json, format: 'png' };
    if (item.url) { const u = await toDataUrl(item.url); return { b64: u.split(',')[1], format: 'png' }; }
    throw new Error('이미지 API가 그림을 돌려주지 않았어요');
}
const JOB_LIMIT_MS = 5 * 60 * 1000;
/** 뽑기 전에 바로 알 수 있는 문제(키·주소 없음) */
function providerProblem() {
    if (S.provider === 'gemini') return S.geminiKey ? '' : 'Gemini API 키가 없어요. 설정 탭에서 넣어 주세요.';
    if (S.provider === 'compat') return S.compatBase ? '' : 'API 주소가 없어요. 설정 탭에서 넣어 주세요.';
    if (S.provider === 'nai' || S.provider === 'st') return '';
    return S.openaiKey ? '' : 'OpenAI API 키가 없어요. 설정 탭에서 넣어 주세요.';
}
/** 뽑는 중에는 집을 통째로 바꾸는 일(불러오기·새로 시작·저장)을 막는다: 나온 사진이 갈 곳을 잃는다 */
function jobsBusy() { if (!st.jobs.size) return false; toast('info', '사진을 뽑는 중이에요. 다 나온 뒤에 해 주세요.'); return true; }
function failSheetHtml() {
    const f = st.lastFail; if (!f) return null;
    return `<h3>뽑지 못했어요</h3><div class="ah-big">${esc(f.err)}</div>
        <div class="ah-dim">고른 것과 적어 둔 내용은 그대로 있어요. 누를 때마다 API 요금이 나가요.</div>
        ${btn('retryGen', '같은 내용으로 다시 뽑기', 'ah-yes ah-wide')}`;
}
function startGenerate(o) {
    const h = house();
    if (!h) return false;
    if (st.jobs.size >= MAX_JOBS) { toast('info', `한 번에 ${MAX_JOBS}장까지만 뽑아요. 조금 기다려 주세요.`); return false; }
    const pp = providerProblem(); if (pp) { toast('warning', pp); return false; }
    let job;
    try { job = buildJob(h, o); } catch (e) { toast('warning', e.message); return false; }
    const whoAt = st.who;
    const entry = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, file: null, kind: job.kind, source: 'generated', who: job.who || st.who, gen: { kind: o.kind, item_ids: o.item_ids || [], cast: o.cast, place: o.place, size: o.size, note: o.note || '', base_id: o.base_id, extra: o.extra, entry_id: o.entry_id, wear: o.wear, frame: o.frame }, prompt: job.prompt || '', caption: job.caption, item_ids: job.item_ids, status: 'pending', error: null, reference: false, favorite: false };
    h.album.push(entry);
    st.jobs.add(entry.id);
    const ac = new AbortController(); job.signal = ac.signal; st.ctl.set(entry.id, ac);
    const timer = setTimeout(() => ac.abort('timeout'), JOB_LIMIT_MS);   // 응답이 없으면 자리를 풀어 준다
    save(); render();
    (async () => {
        let p = null, err = null;
        const stop = () => { if (ac.signal.aborted) throw new Error('aborted'); };
        const work = (async () => {
            job.prompt = await finalPrompt(h, job); entry.prompt = job.prompt; stop();
            const got = await callImageApi(job); stop();
            entry.desc = job.written || job.body || ''; entry.tags = [...new Set([...(job.tagNames || []), ...namesOf(h, job.item_ids)].filter(Boolean))];
            if (got.path) return got.path;
            const img = await compact(got); stop();
            return await uploadB64(img.b64, img.format, entry.id, true);
        })();
        work.catch(() => {});
        try { p = await Promise.race([work, new Promise((_, rej) => ac.signal.addEventListener('abort', () => rej(new Error('aborted'))))]); }
        catch (e) {
            err = ac.signal.aborted ? (ac.signal.reason === 'timeout' ? '5분 동안 응답이 없어서 멈췄어요. 요금이 나갔는지는 API의 사용 내역에서 확인해 주세요.' : '취소했어요.') : clip(e?.message || String(e), 500);
            if (!ac.signal.aborted) console.error('[Snap Diary] 그림 뽑기 실패', e);
        }
        clearTimeout(timer); st.ctl.delete(entry.id);
        st.jobs.delete(entry.id);
        if (!h.album.includes(entry)) { if (p) { entry.file = null; dropFile(h, p); } return; }   // 기다리는 사이에 지움
        const what = isPeople(entry) ? '사진' : '그림';
        if (p) {
            entry.file = p; entry.status = 'done';
            if (job.kind === 'item') { const f = findItem(h, job.item_ids[0]); if (f) { const old = f.it.image; f.it.image = p; dropFile(h, old); } }
            if (o.entry_id) { const m = h.meals.find(x => x.id === o.entry_id); if (m) m.shot = entry.id; }   // 일기의 그 기록에 붙인다
            toast('success', `${what}이 나왔어요: ${entry.caption || KINDS[entry.kind]}`);
            if (o.kind === 'face' && mainPopup?.dlg?.open && !sheet) { save(); render(); curAct = null; sheetStack = []; openSheet(shotSheetHtml(h, entry.id), ['shot', entry.id], { name: 'shot', data: { id: entry.id } }); toast('info', '마음에 들면 "기준 사진으로"를, 아니면 "다시 뽑기"를 눌러 주세요.'); return; }
        } else {
            h.album = h.album.filter(x => x !== entry);   // 실패한 것은 앨범에 남기지 않는다
            st.lastFail = { o, who: whoAt, err };          // 같은 내용으로 다시 뽑을 수 있게 남겨 둔다
            save(); render();
            if (mainPopup?.dlg?.open && !sheet) { curAct = null; sheetStack = []; openSheet(failSheetHtml()); }
            else toast('error', `${what}을 뽑지 못했어요. ${err}`, { timeOut: 15000, extendedTimeOut: 5000 });
            return;
        }
        save(); render(); refreshSheet();
    })();
    return true;
}
function failStaleJobs() {
    let n = 0;
    for (const h of Object.values(S.houses)) for (const e of h.album || []) {
        if ((e.status === 'pending' && !st.jobs.has(e.id)) || e.status === 'failed') { if (e.status === 'pending') st.lost++; e.status = 'drop'; n++; }
    }
    if (n) { for (const h of [...Object.values(S.houses), ...(S.archive || []).flatMap(a => [a.char, a.user]).filter(Boolean)]) if (h.album) h.album = h.album.filter(e => e.status !== 'drop'); persist(); }
}

/* ───────── 하루 기록 ───────── */
function dayRec(h, date) {
    let d = h.days.find(x => x.date === date);
    if (!d) { d = { date, note: '', char: '' }; h.days.push(d); }
    return d;
}
function datesOn(h, date) {
    const out = [];
    for (const d of h.dates) {
        if (d.date === date) out.push({ ...d, label: d.title });
        else if (d.yearly && d.date.slice(5) === date.slice(5) && date > d.date) out.push({ ...d, label: `${d.title} ${Number(date.slice(0, 4)) - Number(d.date.slice(0, 4))}주년` });
    }
    return out;
}
function dayEvents(h, date) {
    const ev = [];
    for (const m of h.meals) if (sday(m) === date) {
        const w = whoMeal(m);
        ev.push({ type: 'meal', meal: m, t: m.created_at, k: `${w === 'both' ? '같이' : whoName(w)} · ${TYPES[typeOf(m)][0]}`, ko: m.text || '사진으로 남긴 기록', en: `${{ both: '{{char}} and {{user}} together', user: '{{user}}', char: '{{char}}' }[w]} (${TYPES[typeOf(m)][1]}): ${m.text || 'a photo'}` });
    }
    for (const key of ['char', 'user']) {
        const hh = peekHouse(key);
        if (!hh) continue;
        const whose = key === 'user' ? `${whoName('user')}의 ` : '';
        const tok = key === 'user' ? '{{user}}\'s own' : '{{char}}\'s';
        for (const [coll, def] of Object.entries(COLLS)) for (const it of hh[coll]) {
            if (!it.seed && sday(it) === date) ev.push({ type: 'in', id: it.id, img: it.image, sub: it.note, reply: it, t: it.created_at, k: whose + def.title, ko: `${it.name} 들임`, en: `added to ${tok} ${def.en.toLowerCase()}: ${it.name}` });
            if (it.removed_at && (it.removed_sd || dayOf(it.removed_at)) === date) ev.push({ type: 'out', id: it.id, t: it.removed_at, k: whose + def.title, ko: `${it.name} 치움`, en: `removed from ${tok} ${def.en.toLowerCase()}: ${it.name}` });
        }
        const o = todayOutfit(hh, date);
        const names = o ? o.item_ids.map(id => hh.wardrobe.find(x => x.id === id)?.name).filter(Boolean) : [];
        if (names.length) ev.push({ type: 'outfit', t: o.created_at, k: '차림', ko: names.join(', '), en: `${key === 'user' ? '{{user}}' : '{{char}}'} wore: ${names.join(', ')}` });
    }
    for (const e of h.album) if (e.status === 'done' && sday(e) === date) ev.push({ type: 'pic', shot: e.id, img: e.file, t: e.created_at, k: `앨범 · ${whoName(whoOf(e))}`, ko: e.caption || KINDS[e.kind], en: `a picture was added to the album: ${e.caption || e.kind}` });
    for (const d of datesOn(h, date)) ev.push({ type: 'date', t: 0, k: '기념일', ko: d.label, en: `the day is: ${d.label}` });
    return ev.sort((a, b) => a.t - b.t);
}
function hasRecord(h, date) {
    return h.meals.some(m => sday(m) === date) || h.days.some(d => d.date === date && (d.note || d.char))
        || ['char', 'user'].some(key => { const hh = peekHouse(key); return hh && (Object.keys(COLLS).some(c => hh[c].some(it => !it.seed && sday(it) === date)) || hh.outfits.some(o => o.date === date)); });
}

/* ───────── 화면: 조각 ───────── */
function replyHtml(x, name) {
    if (st.busy.has(x.id)) return `<div class="ah-reply ah-dim">${esc(name)}의 한마디를 기다리는 중…</div>`;
    return x.reply ? `<div class="ah-reply"><b>${esc(name)}</b>${esc(x.reply)}</div>` : '';
}
function tileHtml(h, it) {
    const pend = h.album.some(e => e.status === 'pending' && e.kind === 'item' && e.item_ids?.[0] === it.id);
    return `<div role="button" tabindex="0" class="ah-tile" data-act="item" data-id="${it.id}">
        <div class="ah-pic">${it.image ? `<img loading="lazy" decoding="async" src="${src(it.image)}" alt="">` : `<span class="ah-ph">${esc([...it.name][0] || '')}</span>`}${pend ? '<span class="ah-wait">뽑는 중</span>' : ''}</div>
        <div class="ah-nm">${esc(it.name)}</div></div>`;
}
function thumbs(items) {
    const cells = items.slice(-4).reverse();
    let out = '';
    for (let i = 0; i < 4; i++) {
        const it = cells[i];
        out += it ? `<span class="ah-on">${it.image ? `<img loading="lazy" decoding="async" src="${src(it.image)}" alt="">` : esc([...it.name][0] || '')}</span>` : '<span></span>';
    }
    return `<div class="ah-th">${out}</div>`;
}

/* ───────── 화면: 집 ───────── */
function homeHtml(h, ch) {
    const roomPic = latest(h, 'room'), pic = latestPeople(h, ch.key);
    const roomBusy = h.album.some(e => e.status === 'pending' && e.kind === 'room');
    const picBusy = h.album.some(e => e.status === 'pending' && isPeople(e));
    const room = h.room.filter(here), ward = h.wardrobe.filter(here), books = h.books.filter(here);
    const lr = lastReply(h);
    const fit = todayOutfit(h), fitNames = fit ? namesOf(h, fit.item_ids) : [];
    const table = h.meals.filter(m => [ch.key, 'both'].includes(whoMeal(m))).sort((a, b) => b.created_at - a.created_at);   // 이 집 주인이 한 일
    const meals = table.filter(m => sday(m) === today());
    const note = h.days.find(d => d.date === today())?.note;
    // 기준 사진(얼굴) 칸: 항상 보이고, 누르면 기준 사진 창
    const face = k => { const f = faces(null, k)[0]; return `<span role="button" tabindex="0" class="ah-face ${f ? '' : 'ah-noface'}" data-act="refSheet" title="${esc(whoName(k))}의 기준 사진${f ? '' : ' 넣기'}">${f ? `<img src="${src(f)}" alt="">` : icon('fa-user-plus')}</span>`; };
    const whoB = (k, nm) => btn('who', `${face(k)}<span class="ah-wn">${esc(nm)}</span>`, `ah-whob ${st.who === k ? 'ah-sel' : ''}`, `data-who="${k}"`);
    // 맨 위 한 줄: 캐릭터의 한마디(내 집에서는 오늘 메모). 설정에서 끌 수 있다
    const line = !S.homeLine ? '' : ch.isUser
        ? `<div role="button" tabindex="0" class="ah-line" data-act="memoToday"><b>오늘 메모</b><span class="${note ? '' : 'ah-none'}">${note ? esc(note) : '오늘 한 줄 남기기'}</span></div>`
        : `<div class="ah-line" ${lr ? 'role="button" tabindex="0" data-act="remarkView"' : ''}><b>${esc(ch.name)}</b><span class="${lr ? '' : 'ah-none'}">${lr ? esc(lr.x.reply) : S.remark ? '아직 남긴 말이 없어요.' : '한마디는 꺼져 있어요.'}</span></div>`;
    return `
    <div class="ah-hero ${roomPic ? '' : 'ah-bare'}">
        ${roomPic ? `<img loading="lazy" decoding="async" src="${src(roomPic.file)}" alt="방 그림" role="button" data-act="shot" data-id="${roomPic.id}"><div class="ah-shade"></div>` : ''}
        <div class="ah-who ah-onhero2">${whoB('char', curChar().name)}${whoB('user', whoName('user'))}</div>
        <div class="ah-tr">${btn('pic', icon('fa-sliders'), 'ah-round', 'title="방 구도 설정"')}</div>
        <div class="ah-ht"><h1>${esc(ch.name)}의 집</h1><small>${roomPic ? shortDate(roomPic) + '에 뽑은 방' : '아직 방 그림이 없어요'}</small></div>
        ${roomPic ? btn('regen', `${icon('fa-rotate')} 다시 뽑기`, 'ah-pill ah-heroact', `data-id="${roomPic.id}"`) : btn('gen', '방 그림 뽑기', 'ah-pill ah-heroact', 'data-kind="room"')}
        ${roomBusy ? '<span class="ah-wait">뽑는 중…</span>' : ''}
    </div>
    <div class="ah-homebody">${line}${startCards(h, ch)}<div class="ah-bento">
        <div class="ah-w ah-photo ah-span2">
            ${pic ? `<img loading="lazy" decoding="async" src="${src(pic.file)}" alt="최근 사진" role="button" data-act="shot" data-id="${pic.id}">` : ''}<span class="ah-tag">최근 사진</span>
            ${btn('gen', `${icon('fa-wand-magic-sparkles')} 사진 만들기`, 'ah-pill ah-cta', 'data-kind="free"')}
            ${picBusy ? '<span class="ah-wait">뽑는 중…</span>' : ''}
        </div>
        <div role="button" tabindex="0" class="ah-w ah-box" data-act="page" data-coll="wardrobe"><div class="ah-hd">옷장 <i>${ward.length}</i></div>${thumbs(ward)}${fitNames.length ? `<div class="ah-fit">오늘 · ${esc(fitNames.join(', '))}</div>` : ''}</div>
        <div role="button" tabindex="0" class="ah-w ah-box" data-act="goMeal"><div class="ah-hd">한 일 <i>${meals.length ? `오늘 ${meals.length}` : ''}</i></div>
            <div class="ah-names">${table.slice(0, 3).map(m => `<span><em>${TYPES[typeOf(m)][0]}${whoMeal(m) === 'both' ? ' · 같이' : ''}</em> ${esc(m.text || '사진')}</span>`).join('') || '<span><em>오늘 뭐 했는지 남겨 보세요</em></span>'}</div></div>
        <div role="button" tabindex="0" class="ah-w ah-box" data-act="page" data-coll="books"><div class="ah-hd">물건 <i>${books.length}</i></div>${thumbs(books)}</div>
        <div role="button" tabindex="0" class="ah-w ah-box" data-act="page" data-coll="room"><div class="ah-hd">방 <i>${room.length}</i></div>${thumbs(room)}</div>
    </div></div>`;
}
function pageHtml(h, ch) {
    const coll = st.page, def = COLLS[coll];
    const items = h[coll].filter(here), past = h[coll].filter(it => !here(it));
    let body = '';
    if (coll !== 'books') {
        const kind = coll === 'wardrobe' ? 'outfit' : 'room';
        const done = kind === 'outfit' ? latestPeople(h, ch.key) : latest(h, kind), busy = h.album.some(e => e.status === 'pending' && (kind === 'outfit' ? isPeople(e) : e.kind === kind));
        body += `<div class="ah-slim">${done ? `<img loading="lazy" decoding="async" src="${src(done.file)}" alt="" role="button" data-act="shot" data-id="${done.id}">` : ''}
            <span>${busy ? '그림을 뽑는 중…' : done ? `${shortDate(done)}에 뽑은 ${kind === 'outfit' ? '사진' : '방 그림'}` : kind === 'outfit' ? '아직 뽑은 사진이 없어요.' : '아직 방 그림이 없어요.'}</span>
            ${kind === 'room' && done ? btn('regen', `${icon('fa-rotate')} 다시 뽑기`, 'ah-pill ah-soft', `data-id="${done.id}"`) : (kind === 'outfit' ? btn('gen', `${icon('fa-wand-magic-sparkles')} 사진 만들기`, 'ah-pill ah-soft', 'data-kind="free" data-frame="full"') : btn('gen', '방 그림 뽑기', 'ah-pill ah-soft', 'data-kind="room"'))}</div>`;
    }
    if (coll === 'wardrobe') {
        const o = todayOutfit(h);
        const names = o ? namesOf(h, o.item_ids) : [];
        body += `<div class="ah-wear"><div class="ah-h">오늘 차림${btn('outfit', `${icon('fa-shirt')} ${names.length ? '바꾸기' : '고르기'}`, 'ah-pill ah-soft')}</div>
            <div class="ah-wnames ${names.length ? '' : 'ah-none'}">${names.length ? esc(names.join(', ')) + (o.note ? ' · ' + esc(o.note) : '') : '그림 없이 오늘 입은 것만 정해 둘 수 있어요.'}</div>${o ? replyHtml(o, ch.name) : ''}</div>`;
    }
    const cats = [...def.cats];
    for (const it of items) if (!cats.includes(it.category || '기타')) cats.push(it.category);
    for (const cat of cats) {
        const list = items.filter(it => (it.category || '기타') === cat);
        if (list.length) body += `<div class="ah-cat">${cat}</div><div class="ah-grid">${list.map(it => tileHtml(h, it)).join('')}</div>`;
    }
    if (!items.length) body += `<div class="ah-empty">아직 아무것도 없어요.</div>`;
    if (past.length) body += `<details class="ah-past"><summary>예전에 있던 것 ${past.length}</summary><div class="ah-grid">${past.map(it => tileHtml(h, it)).join('')}</div></details>`;
    return `<div class="ah-sub">${btn('back', '‹', 'ah-round', 'title="집으로"')}<b>${def.title}</b>${btn('addItem', '+', 'ah-round ah-dark', `data-coll="${coll}" title="${def.add}"`)}</div>${body}`;
}
function dayCell(h, ds) {
    const [y, m, d] = ds.split('-').map(Number);
    const has = hasRecord(h, ds) || h.album.some(e => e.status === 'done' && sday(e) === ds);
    return `<div role="button" tabindex="0" class="ah-d ${has ? 'ah-has' : ''} ${ds === today() ? 'ah-now' : ''} ${ds === st.date ? 'ah-sel' : ''}" data-act="date" data-date="${ds}" title="${m}월 ${d}일">
        <span class="ah-w7">${WEEK[mkDate(y, m - 1, d).getDay()]}</span><span class="ah-n">${d}</span>${datesOn(h, ds).length ? '<span class="ah-mark"></span>' : ''}<span class="ah-dots">${has ? '<i></i>' : ''}</span></div>`;
}
function diaryHtml(h, ch) {
    const d = st.date, isToday = d === today(), week = !st.cal;
    const [y, m, dd] = d.split('-').map(Number);
    const wd = mkDate(y, m - 1, dd).getDay();
    const rec = h.days.find(x => x.date === d) || { note: '', char: '' };
    const cname = charWho().name;
    const fit = key => { const hh = peekHouse(key); const o = hh ? todayOutfit(hh, d) : null; const names = o ? o.item_ids.map(id => hh.wardrobe.find(x => x.id === id)?.name).filter(Boolean) : []; return { o, names }; };
    const fits = { char: fit('char'), user: fit('user') };
    const mw = st.mealWho || st.who;
    const evs = dayEvents(h, d).filter(e => e.type !== 'outfit' && e.type !== 'date').sort((a, b) => isToday ? b.t - a.t : a.t - b.t);
    const realClock = storyNow().mode === 'real';
    const time = (t, x) => x && x.stm !== undefined ? x.stm : realClock ? hhmm(t) : '';   // 이야기 속 시각을 적어 둔 기록은 그 시각, 가상 날짜를 쓸 때 예전 기록은 비움
    let cal;
    if (week) {
        let cells = '';
        for (let i = 0; i < 7; i++) cells += dayCell(h, shiftDate(d, i - wd));
        cal = `<div class="ah-weekrow">${btn('day', '‹', 'ah-nav7', 'data-n="-7" title="이전 주"')}<div class="ah-cal ah-week">${cells}</div>${btn('day', '›', 'ah-nav7', 'data-n="7" title="다음 주"')}</div>`;
    } else {
        const first = mkDate(y, m - 1, 1).getDay(), last = mkDate(y, m, 0).getDate();
        let cells = WEEK.map(w => `<div class="ah-wd">${w}</div>`).join('') + '<div class="ah-d ah-off"></div>'.repeat(first);
        for (let i = 1; i <= last; i++) cells += dayCell(h, `${y}-${pad(m)}-${pad(i)}`);
        cal = `<div class="ah-cal ah-month">${cells}</div>`;
    }
    const big = week ? `<div class="ah-num">${dd}</div><div class="ah-tx"><b>${m}월 · ${WEEK[wd]}요일</b><span>${isToday ? '오늘' : y + '년'}</span></div>` : `<div class="ah-mo">${m}월<small>${y}</small></div>`;
    const ctl = (isToday ? '' : btn('date', '오늘', 'ah-pill', `data-date="${today()}"`))
        + (week ? '' : btn('month', '‹', 'ah-round', 'data-n="-1" title="이전 달"') + btn('month', '›', 'ah-round', 'data-n="1" title="다음 달"'))
        + btn('cal', `${icon('fa-calendar')} ${week ? '달 전체' : '접기'}`, 'ah-pill');
    let list = '', shots = '';
    for (const e of evs) {
        const shotOf = e.type === 'meal' ? h.album.find(x => x.id === e.meal.shot && x.file) : null;
        if (e.type === 'meal' && (e.meal.photo || shotOf)) {
            const mm = e.meal;
            shots += `<div role="button" tabindex="0" class="ah-mealshot" data-act="meal" data-id="${mm.id}"><img loading="lazy" decoding="async" src="${src(shotOf ? shotOf.file : mm.photo)}" alt="">${mm.text ? `<div class="ah-cap">${esc(mm.text)}</div>` : ''}
                <div class="ah-meta"><span>${time(mm.created_at, mm)}</span><span class="ah-stamp">${esc(e.k)}</span>${shotOf ? '<span class="ah-stamp">뽑은 그림</span>' : ''}</div>${replyHtml(mm, cname)}</div>`;
            continue;
        }
        const attr = e.type === 'meal' ? `data-act="meal" data-id="${e.meal.id}"` : e.type === 'pic' ? `data-act="shot" data-id="${e.shot}"` : `data-act="item" data-id="${e.id}"`;
        list += `<div role="button" tabindex="0" class="ah-ev" ${attr}><time>${time(e.t, e.meal || e.reply)}</time><div class="ah-b"><div class="ah-k">${e.k}</div><div class="ah-t">${esc(e.ko)}</div>${e.sub ? `<div class="ah-s">${esc(e.sub)}</div>` : ''}${e.type === 'meal' ? replyHtml(e.meal, cname) : e.reply ? replyHtml(e.reply, cname) : ''}</div>${e.img ? `<img loading="lazy" decoding="async" src="${src(e.img)}" alt="">` : ''}</div>`;
    }
    return `
    <div class="ah-dhead"><div class="ah-bigd">${big}</div><div class="ah-ctl">${ctl}</div></div>
    ${cal}
    ${week ? '' : `<div class="ah-daytitle">${dateLabel(d)}${isToday ? '<small>오늘</small>' : ''}</div>`}
    ${datesOn(h, d).map(x => `<div role="button" tabindex="0" class="ah-anniv" data-act="delDate" data-id="${x.id}" title="눌러서 지우기">${esc(x.label)}</div>`).join('')}
    ${isToday ? `<div class="ah-compose">
        <div class="ah-crow"><span class="ah-k">누가?</span><div class="ah-who ah-whoc">${['char', 'user', 'both'].map(k => btn('mealWho', esc(whoName(k)), `ah-whob ${mw === k ? 'ah-sel' : ''}`, `data-val="${k}"`)).join('')}</div></div>
        <div class="ah-crow"><span class="ah-k">무엇을?</span><div class="ah-tchips">${Object.entries(TYPES).map(([k, v]) => btn('mealType', v[0], `ah-link ${st.mealType === k ? 'ah-sel' : ''}`, `data-val="${k}"`)).join('')}</div></div>
        <textarea id="ah_meal" rows="2" placeholder="${mw === 'both' ? '둘이 오늘 뭐 했어?' : esc(whoName(mw)) + ', 오늘 뭐 했어?'}" aria-label="오늘 한 일"></textarea>
        ${formPhoto ? `<div class="ah-crow ah-photorow"><span class="ah-thumb"><img src="data:image/jpeg;base64,${formPhoto}" alt="붙인 사진">${btn('mealPhoto', '×', 'ah-thumbx', 'title="사진 빼기"')}</span>
            <div class="ah-tchips">${btn('photoKeep', '기록에 사진도 남기기', `ah-link ${st.photoKeep ? 'ah-sel' : ''}`, 'data-val="1"')}${btn('photoKeep', '그림 뽑을 때 참고로만', `ah-link ${st.photoKeep ? '' : 'ah-sel'}`, 'data-val="0"')}</div></div>` : ''}
        <div class="ah-bar">${formPhoto ? '' : btn('mealPhoto', `${icon('fa-upload')} 사진 올리기`, 'ah-link')}${btn('fromChat', st.drafting ? '읽는 중…' : `${icon('fa-comments')} 채팅에서 가져오기`, 'ah-link')}${btn('mealGo', '남기기', 'ah-go')}</div></div>` : ''}
    <div class="ah-wgrid">
        <div role="button" tabindex="0" class="ah-trow ah-span2" data-act="memo"><span class="ah-k">오늘의 한 줄</span><span class="ah-v ${rec.note ? '' : 'ah-none'}">${rec.note ? `<span class="ah-mine">${esc(rec.note)}</span>` : isToday ? '오늘 한 줄 남기기' : '이 날 한 줄 남기기'}
            ${st.busy.has('day:' + d) ? `<div class="ah-reply ah-dim">${esc(cname)}의 한 줄을 기다리는 중…</div>` : rec.char ? `<div class="ah-reply"><b>${esc(cname)}</b>${esc(rec.char)}</div>` : ''}</span></div>
        ${['char', 'user'].map(key => { const { o, names } = fits[key]; return o || isToday ? `<div ${isToday ? `role="button" tabindex="0" data-act="outfit" data-who="${key}"` : ''} class="ah-trow"><span class="ah-k">${esc(whoName(key))}의 차림</span><span class="ah-v ${names.length ? '' : 'ah-none'}">${names.length ? esc(names.join(', ')) + (o.note ? ' · ' + esc(o.note) : '') : '오늘 입을 옷 고르기'}${o && key === 'char' ? replyHtml(o, cname) : ''}</span></div>` : ''; }).join('')}
    </div>
    ${!evs.length && !rec.note && !fits.char.o && !fits.user.o ? `<div class="ah-empty ah-short">${isToday ? '아직 아무것도 없어요. 남기고 싶은 날에만 남겨요.' : '아무 기록 없는 날.'}</div>` : ''}
    ${shots}${list ? `<div class="ah-listcard">${list}</div>` : ''}
    ${btn('addDate', '이 날을 기념일로 정하기', 'ah-textlink')}`;
}

function startCards(h, ch) {
    const key = houseKey();
    const step = h.settings.noStart ? 0 : !faces(h).length ? 1 : !h.wardrobe.some(here) ? 2 : !h.album.some(e => isPeople(e) && e.gen?.kind !== 'face' && [ch.key, 'both'].includes(whoOf(e))) ? 3 : 0;
    const skip = btn('startSkip', '건너뛰기', 'ah-textlink');
    let out = '';
    if (step === 1) out += `<div class="ah-start"><small>시작 1/3</small><b>기준 사진 넣기</b><span>${esc(ch.name)}의 얼굴 사진을 한 장 넣어 두면 사진을 만들 때 그 얼굴에 맞춰 그려요. 사진이 없으면 시트만 읽고 증명사진처럼 뽑을 수 있어요.</span>
        <div class="ah-row">${btn('refUpload', `${icon('fa-upload')} 사진 올리기`, 'ah-pill ah-dark', `data-who="${ch.key}"`)}${btn('avatarRef', `${icon('fa-user')} 아바타 쓰기`, 'ah-pill ah-soft', `data-who="${ch.key}"`)}${btn('faceGen', `${icon('fa-wand-magic-sparkles')} 시트 기반으로 만들기`, 'ah-pill ah-soft', `data-who="${ch.key}"`)}</div>${skip}</div>`;
    else if (step === 2) out += `<div class="ah-start"><small>시작 2/3</small><b>옷 하나 넣기</b><span>옷장에 옷을 넣어 두면 사진을 만들 때 골라서 입힐 수 있어요. 옷 사진이 있으면 그대로 참고해요.</span>
        <div class="ah-row">${btn('addItem', `${icon('fa-shirt')} 옷 넣기`, 'ah-pill ah-dark', 'data-coll="wardrobe"')}</div>${skip}</div>`;
    else if (step === 3) out += `<div class="ah-start"><small>시작 3/3</small><b>첫 사진 만들기</b><span>누가 나올지, 무엇을 입고 무엇을 하는지 고르면 한 장을 뽑아요.</span>
        <div class="ah-row">${btn('gen', `${icon('fa-wand-magic-sparkles')} 사진 만들기`, 'ah-pill ah-dark', 'data-kind="free" data-frame="full"')}</div>${skip}</div>`;
    if (st.seeding.has(key)) out += `<div class="ah-start"><b>${esc(ch.name)}의 집을 둘러보는 중…</b><span>캐릭터 시트를 읽고 원래 있던 가구와 물건을 채우고 있어요.</span></div>`;
    else if (!h.seeded && !step) out += `<div class="ah-start"><b>방과 물건이 비어 있어요</b><span>${st.seedFailed.has(key) ? '모델이 답하지 못했어요. 연결을 확인하고 다시 해 보세요.' : '캐릭터 시트에 맞게 가구 3개와 물건 3개를 먼저 채울 수 있어요. 사진의 배경과 소품으로 쓰여요.'}</span>
        <div class="ah-row">${btn('seed', '원래 있던 것 채우기', 'ah-pill ah-dark')}${btn('seedSkip', '빈 채로 두기', 'ah-pill ah-soft')}</div></div>`;
    return out;
}

/* ───────── 화면: 앨범 ───────── */
function albumHtml(h) {
    const filters = { all: '전체', fav: '즐겨찾기', people: '인물 사진', parts: '재료 그림', upload: '올린 사진', ref: '기준 사진' };
    const f = st.filter, w = st.albumWho;
    const list = h.album.filter(e => (w === 'all' || whoOf(e) === w) && (f === 'all' || (f === 'fav' ? e.favorite : f === 'ref' ? e.reference : f === 'people' ? isPeople(e) : f === 'parts' ? (e.kind !== 'upload' && !isPeople(e)) : e.kind === f))).sort((a, b) => b.created_at - a.created_at);
    const shape = e => e.kind === 'room' ? 'ah-hw' : e.kind === 'item' ? 'ah-hs' : '';
    return `<div class="ah-sub"><b>앨범</b>${btn('gen', `${icon('fa-wand-magic-sparkles')} 사진 만들기`, 'ah-pill', 'data-kind="free"')}${btn('upload', `${icon('fa-upload')} 사진 올리기`, 'ah-pill')}</div>
    <div class="ah-who ah-who4">${[['all', '전체'], ['char', whoName('char')], ['user', whoName('user')], ['both', '같이']].map(([k, v]) => btn('albumWho', esc(v), `ah-whob ${k === w ? 'ah-sel' : ''}`, `data-val="${k}"`)).join('')}</div>
    <div class="ah-filters">${Object.entries(filters).map(([k, v]) => btn('filter', v, `ah-fchip ${k === f ? 'ah-sel' : ''}`, `data-f="${k}"`)).join('')}</div>
    ${list.length ? `<div class="ah-album">${[0, 1].map(col => `<div class="ah-acol">${list.filter((e, n) => n % 2 === col).map(e => `<div role="button" tabindex="0" class="ah-shot" data-act="shot" data-id="${e.id}">
        ${e.status === 'done' && e.file ? `<img loading="lazy" decoding="async" src="${src(e.file)}" alt="${esc(e.caption)}">` : `<div class="ah-hold ${shape(e)}"></div>`}
        ${e.status === 'pending' ? '<span class="ah-wait">뽑는 중…</span>' : ''}
        ${e.reference ? '<span class="ah-tag">기준</span>' : whoOf(e) === 'both' ? '<span class="ah-tag">같이</span>' : ''}${e.status === 'done' && e.file ? favStar(e) : ''}</div>`).join('')}</div>`).join('')}</div>`
        : `<div class="ah-empty">${f === 'ref' ? '기준 사진이 없어요.<br>집 화면 맨 위의 얼굴 칸을 눌러 넣으면 얼굴이 유지돼요.' : f === 'fav' ? '즐겨찾기한 게 없어요.' : w === 'both' ? '같이 찍은 사진이 아직 없어요.<br>사진 만들기에서 "둘 다"를 고르면 여기 모여요.' : '아직 한 장도 없어요.<br>만든 사진·그림과 올린 사진이 여기 모여요.'}</div>`}`;
}

/* ───────── 화면: 설정 ───────── */
const BOOL_KEYS = new Set(['homeLine', 'quickButton', 'compatEdits', 'autoSeed', 'writer', 'writerChat', 'remark', 'inject', 'roomKeep']);
function setHtml(h, ch) {
    const chips = (scope, key, opts, cur) => `<div class="ah-chips">${opts.map(([v, l]) => btn('setChip', esc(l), `ah-chip ${String(cur) === String(v) ? 'ah-sel' : ''}`, `data-scope="${scope}" data-key="${key}" data-val="${esc(v)}"`)).join('')}</div>`;
    const inp = (scope, key, v, ph = '', type = 'text') => `<input class="ah-in" type="${type}" data-scope="${scope}" data-key="${key}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
    const ta = (scope, key, v, ph = '', rows = 2) => `<textarea class="ah-in" rows="${rows}" data-scope="${scope}" data-key="${key}" placeholder="${esc(ph)}">${esc(v)}</textarea>`;
    const onoff = (key, on, off) => chips('s', key, [['true', on], ['false', off]], !!S[key]);
    const prov = ['gemini', 'compat', 'st', 'nai'].includes(S.provider) ? S.provider : 'openai';
    const known = new Map(MODELS[prov] || []);
    for (const id of S[prov + 'Models'] || []) if (!known.has(id)) known.set(id, id);
    const model = S[prov + 'Model'] || '';
    const custom = st.customModel || !known.has(model);
    const hs = (rawHouse(charWho()) || h).settings;      // 방 구도·그림체는 한 벌(캐릭터 집 기준)
    const now = storyNow(); const ck = clockOf() || {};
    let profiles = [];
    try { profiles = ctx().ConnectionManagerRequestService.getSupportedProfiles(); } catch { /* 연결 관리자 없음 */ }
    const keyPh = { openai: 'sk-...', gemini: 'Gemini API 키', compat: '키 (없는 곳은 비워 둠)' }[prov];
    const person = key => { const w = key === 'user' ? userWho() : charWho(); const hh = rawHouse(w); const sc = key === 'user' ? 'hu' : 'hc';
        return `<div class="ah-person"><b>${esc(w.name)}</b>
        <span class="ah-lbl2">기준 사진 (얼굴을 맞추는 데 씀 · 최대 4장)</span>
        <div class="ah-refs">${h.album.filter(e => e.reference && e.file && whoOf(e) === key).slice(-4).map(e => `<img role="button" tabindex="0" data-act="shot" data-id="${e.id}" src="${src(e.file)}" alt="기준 사진">`).join('') || '<em>아직 없어요</em>'}</div>
        <div class="ah-row ah-wrap">${btn('refUpload', `${icon('fa-upload')} 사진 올리기`, 'ah-pill ah-soft', `data-who="${key}"`)}${btn('avatarRef', `${icon('fa-user')} 아바타 쓰기`, 'ah-pill ah-soft', `data-who="${key}"`)}</div>
        <label>생김새 (그림용)${ta(sc, 'look', hh.settings.look, '머리, 체형, 인상 등. 영어로 적으면 더 잘 따라요')}</label>
        <label>어떤 집인지${ta(sc, 'place', hh.settings.place, '오래된 원룸, 바닷가 오두막 등')}</label></div>`; };
    return `<div class="ah-sub"><b>설정</b></div>
    <div class="ah-setcard" id="ah_sec_clock"><h4>이야기 속 시간</h4>
        ${chips('c', 'mode', [['chat', '채팅에서 읽기'], ['manual', '직접 입력'], ['real', '실제 날짜']], now.mode)}
        <div class="ah-big ah-clocknow">${dateLabel(now.date)}${now.time ? ' ' + now.time : ''} <small>${Number(now.date.slice(0, 4))}년</small></div>
        <div class="ah-dim">${now.src === 'chat' ? `채팅 ${now.idx + 1}번째 글에 적힌 날짜예요.` : now.mode === 'chat' ? `채팅에서 날짜를 찾지 못했어요. ${ck.date ? '아래에 적어 둔 날짜를 써요.' : '지금은 실제 날짜를 쓰고 있어요. 아래에 이야기 속 날짜를 적어 두세요.'}` : now.mode === 'manual' ? '직접 정한 날짜예요. 이야기가 넘어가면 여기서 바꿔 주세요.' : '실제 달력을 그대로 써요.'}</div>
        ${now.mode === 'real' ? '' : `<label>${now.mode === 'chat' ? '채팅에 날짜가 없을 때 쓸 날짜' : '날짜'}<input class="ah-in" type="date" data-scope="c" data-key="date" value="${esc(ck.date || '')}"></label>
        <label>시각 (비워도 됨)<input class="ah-in" type="time" data-scope="c" data-key="time" value="${esc(ck.time || '')}"></label>
        <div class="ah-row ah-wrap">${btn('clockShift', '‹ 하루 전', 'ah-pill ah-soft', 'data-n="-1"')}${btn('clockShift', '하루 뒤 ›', 'ah-pill ah-soft', 'data-n="1"')}</div>`}
        <div class="ah-dim">일기·달력·오늘 차림·기념일의 "오늘"이 이 날짜로 돌아가요. "채팅에서 읽기"는 글에 적힌 날짜(2025-03-14, 3월 14일, March 14 같은 꼴)만 읽고 모델을 부르지 않아요. 이미 남긴 기록의 날짜는 바뀌지 않아요.</div>
    </div>
    <div class="ah-setcard"><h4>AI 모델</h4>
        <label>캐릭터의 말 · 한마디, 일기의 한 줄<select class="ah-in" data-scope="s" data-key="profileId"><option value="">지금 연결된 모델</option>${profiles.map(p2 => `<option value="${esc(p2.id)}" ${p2.id === S.profileId ? 'selected' : ''}>${esc(p2.name)}</option>`).join('')}</select></label>
        <label>판단 · 작성 · 이미지 프롬프트, 처음 살림, 채팅에서 가져오기<select class="ah-in" data-scope="s" data-key="profileWork"><option value="__same" ${S.profileWork === '__same' ? 'selected' : ''}>위와 같은 모델</option><option value="" ${S.profileWork === '' ? 'selected' : ''}>지금 연결된 모델</option>${profiles.map(p2 => `<option value="${esc(p2.id)}" ${p2.id === S.profileWork ? 'selected' : ''}>${esc(p2.name)}</option>`).join('')}</select></label>
        <div class="ah-dim">목록에는 실리태번의 연결 프로필이 나와요. 캐릭터의 말은 롤플에 쓰는 모델이 어울리고, 판단·작성은 빠르고 싼 모델로도 돼요. 그림을 그리는 곳은 아래 "그림 API"에서 따로 고릅니다.</div>
    </div>
    <div class="ah-setcard"><h4>그림 API</h4>
        ${chips('s', 'provider', [['openai', 'OpenAI'], ['gemini', 'Gemini'], ['nai', 'NovelAI'], ['compat', 'OpenAI 호환 주소'], ['st', '실리태번 이미지 확장']], prov)}
        ${prov === 'nai' ? `<div class="ah-dim">실리태번의 API 연결(NovelAI)에 넣어 둔 키를 그대로 써요. 여기에 키를 따로 넣지 않아요. 참고 사진은 보내지 못해서 글(태그)로만 그리고, 묘사도 태그로 써요.</div>
        <label>모델<select class="ah-in" data-scope="model" data-key="naiModel">${[...known].map(([id, l]) => `<option value="${esc(id)}" ${!custom && id === model ? 'selected' : ''}>${esc(l)} · ${esc(id)}</option>`).join('')}<option value="__custom" ${custom ? 'selected' : ''}>직접 입력…</option></select></label>
        ${custom ? inp('s', 'naiModel', model, '모델 이름 직접 입력') : ''}
        <label>품질 태그 (앞에 붙음)${ta('s', 'naiQuality', S.naiQuality, '', 2)}</label>
        <label>빼고 싶은 것 (네거티브)${ta('s', 'naiNegative', S.naiNegative, '', 3)}</label>
        <label>스텝 (1~50)${inp('s', 'naiSteps', S.naiSteps, '28', 'number')}</label>
        <label>프롬프트 따르는 정도${inp('s', 'naiScale', S.naiScale, '5', 'number')}</label>` : prov === 'st' ? `<div class="ah-dim">실리태번 확장 탭의 Image Generation에서 고른 곳(NovelAI, ComfyUI, Stability 등)으로 그려요. 키와 모델은 거기서 정합니다. 참고 사진은 보내지 못하고, 그림은 실리태번 갤러리 폴더에 저장돼요.</div>` : `
        ${prov === 'compat' ? `<label>API 주소 (…/v1 까지)${inp('s', 'compatBase', S.compatBase, 'https://…/v1')}</label>` : ''}
        <label>API 키${inp('s', prov + 'Key', S[prov + 'Key'], keyPh, 'password')}</label>
        <label>모델<select class="ah-in" data-scope="model" data-key="${prov}Model">${[...known].map(([id, l]) => `<option value="${esc(id)}" ${!custom && id === model ? 'selected' : ''}>${esc(l === id ? id : `${l} · ${id}`)}</option>`).join('')}<option value="__custom" ${custom ? 'selected' : ''}>직접 입력…</option></select></label>
        ${custom ? inp('s', prov + 'Model', model, '모델 이름 직접 입력') : ''}
        <div class="ah-row">${btn('refreshModels', `${icon('fa-rotate')} 모델 목록 새로 받기`, 'ah-pill ah-soft')}</div>`}
        ${prov === 'compat' ? `<span class="ah-lbl2">참고 사진</span>${onoff('compatEdits', '보내기 (/images/edits 되는 곳)', '안 보내기')}<div class="ah-dim">OpenAI와 같은 방식(/images/generations)을 쓰는 서비스나 내 컴퓨터의 서버 주소를 넣어요. 브라우저에서 바로 부르기 때문에, 브라우저 요청을 막아 둔 서비스는 안 될 수 있어요.</div>` : ''}
        ${prov === 'openai' ? `<span class="ah-lbl2">품질</span>${chips('s', 'quality', [['low', 'low'], ['medium', 'medium'], ['high', 'high'], ['xhigh', 'xhigh'], ['max', 'max']], S.quality)}<div class="ah-dim">xhigh, max는 GPT Image 2.5 이상만.</div>
        <details class="ah-past"><summary>API 주소</summary>${inp('s', 'openaiBase', S.openaiBase, 'https://api.openai.com/v1')}</details>` : ''}
        <div class="ah-dim">그림은 "뽑기"를 누를 때만 만들어요. 키는 실리태번 설정 파일에 그대로 저장됩니다.</div>
    </div>
    <div class="ah-setcard"><h4>그림체</h4>
        ${chips('s', 'styleMode', Object.entries(STYLES).map(([k, v]) => [k, v[0]]), S.styleMode in STYLES ? S.styleMode : 'natural')}
        ${prov === 'nai' ? '<div class="ah-dim">NovelAI에서는 그림체 대신 위의 품질 태그를 써요. "수동"으로 적은 글은 태그로 같이 붙어요.</div>' : ''}
        ${S.styleMode === 'manual' ? ta('s', 'styleManual', S.styleManual, '직접 쓰는 그림체 프롬프트 (영어 권장). {{묘사}}를 넣으면 그 자리에 장면 묘사가 들어가고, 없으면 맨 뒤에 붙어요.', 5)
            : S.styleMode === 'natural' || !(S.styleMode in STYLES) ? '<div class="ah-dim">기본: 친구가 폰으로 찍어 준 자연스러운 스냅 사진처럼 그려요. 포즈 잡은 화보나 광고 느낌을 피하고, 기준 사진의 얼굴을 지키게 합니다. 기본 문장의 내용은 화면에 보이지 않고, 프롬프트 창에는 {{기본:…}} 표시로만 나와요. 직접 쓰려면 "수동"을 고르세요.</div>'
            : `<div class="ah-dim">자동: ${esc(STYLES[S.styleMode][1])}</div>`}
        <label>덧붙일 그림체 (비워도 됨)${ta('h', 'style', hs.style)}</label>
    </div>
    <div class="ah-setcard"><h4>이미지 프롬프트</h4>
        <span class="ah-lbl2">묘사 부분</span>${onoff('writer', '모델이 시트를 읽고 쓰기', '기본 문장만')}
        ${S.writer ? `<span class="ah-lbl2">최근 대화 6개</span>${onoff('writerChat', '같이 읽기', '안 읽기')}` : ''}
        <div class="ah-dim">보내는 순서: 고정 프롬프트(시점) → 화질 → 그림체 → 묘사. 기본 그림체로 사람을 그릴 때는 기본 문장이 앞뒤를 감싸요. 뽑기 전에 "프롬프트 보기 · 고치기"로 한 장씩 고칠 수도 있어요.</div>
        <label>고정: 화질 · 공통${ta('fx', 'quality', S.fixed.quality, '', 3)}</label>
        <label>고정: 전신 사진의 시점${ta('fx', 'outfit', S.fixed.outfit, '', 3)}</label>
        <label>고정: 인물 사진의 스냅 느낌 (시선·구도는 장마다 바뀜)${ta('fx', 'candid', S.fixed.candid, '', 4)}</label>
        <label>고정: 물건 그림의 시점${ta('fx', 'item', S.fixed.item, '', 3)}</label>
        <label>고정: 시트 기반 기준 얼굴 (증명사진)${ta('fx', 'face', S.fixed.face, '', 4)}</label>
        <div class="ah-row">${btn('fixedReset', `${icon('fa-rotate-left')} 고정 프롬프트를 기본값으로`, 'ah-pill ah-soft')}</div>
    </div>
    <div class="ah-setcard" id="ah_sec_room"><h4>방 구도</h4>
        ${chips('h', 'roomView', Object.entries(VIEWS).map(([k, v]) => [k, v[0]]), hs.roomView in VIEWS ? hs.roomView : 'wide')}
        <span class="ah-lbl2">그림 모양</span>${chips('h', 'roomSize', Object.entries(ROOM_SIZES).map(([k, v]) => [k, v[0]]), hs.roomSize in ROOM_SIZES ? hs.roomSize : '1536x1024')}
        <span class="ah-lbl2">새 방 그림을 뽑을 때</span>${chips('h', 'roomKeep', [['false', '매번 새로 그리기 (권장)'], ['true', '이전 방 그림을 참고로 이어 그리기']], !!hs.roomKeep)}
        <div class="ah-dim">이전 그림을 참고로 보내면 구도는 이어지지만 그림이 망가지는 일이 잦아요. "다시 뽑기"는 이 설정과 상관없이 항상 새로 그려요.</div>
        <label>구도에 덧붙일 말 (영어 권장)${ta('h', 'roomNote', hs.roomNote, 'evening, only the desk lamp is on')}</label>
    </div>
    <div role="button" tabindex="0" class="ah-setcard ah-golink" data-act="saves"><h4>저장 · 불러오기</h4><div class="ah-dim">지금 이야기: ${esc(charWho().name)} × ${esc(userWho().name)} · 저장 ${S.archive.length}칸</div><span class="ah-go2">›</span></div>
    <div class="ah-setcard"><h4>사람마다 따로</h4>
        <div class="ah-dim">기준 사진, 생김새, 집 설명만 사람마다 따로 둬요. 나머지 설정은 둘이 같이 써요.</div>
        ${person('char')}${person('user')}
    </div>
    <div class="ah-setcard"><h4>한마디 · 롤플</h4>
        <span class="ah-lbl2">넣거나 남기면 캐릭터의 한마디 (그때마다 모델 1번)</span>${onoff('remark', '켜기', '끄기')}
        <span class="ah-lbl2">한마디 언어</span>${chips('s', 'remarkLang', [['ko', '한국어'], ['en', 'English']], S.remarkLang)}
        <span class="ah-lbl2">롤플에 집 상태 알려주기</span>${onoff('inject', '켜기', '끄기')}
        ${S.inject ? `<label>넣는 깊이 (0 = 맨 아래)${inp('s', 'injectDepth', S.injectDepth, '4', 'number')}</label>` : ''}
    </div>
    <div class="ah-setcard"><h4>저장</h4>
        <span class="ah-lbl2">뽑은 그림 저장 형식</span>${chips('s', 'saveFormat', [['webp', 'WebP로 작게 (권장)'], ['orig', '원본 그대로']], S.saveFormat)}
        <span class="ah-lbl2">새 집을 처음 열 때</span>${onoff('autoSeed', '원래 있던 것 채우기 (모델 1번)', '빈 집으로')}
        <div class="ah-dim">사진은 실리태번을 돌리는 기기(컴퓨터, 서버, 터멕스를 돌리는 폰)의 <b>data/사용자/user/images/AtHome-${esc(ch.name)}/</b> 에 저장돼요. 기록(글)은 실리태번 설정 파일에 들어갑니다. 이 집의 사진 ${h.album.filter(e => e.file).length}장.</div>
    </div>
    <div class="ah-setcard"><h4>화면</h4>
        <span class="ah-lbl2">집 화면 맨 위의 한마디 줄 (내 집에서는 오늘 메모)</span>${onoff('homeLine', '보이기', '숨기기')}
        <span class="ah-lbl2">채팅 입력창의 바로가기 버튼</span>${onoff('quickButton', '보이기', '숨기기')}
        <span class="ah-lbl2">색</span>${chips('s', 'theme', [['auto', '실리태번 테마에 맞춤'], ['light', '밝게'], ['dark', '어둡게']], S.theme)}
        <div class="ah-dim">Snap Diary v${VERSION}</div>
    </div>`;
}
const SHARED_SET = ['roomView', 'roomSize', 'roomKeep', 'roomNote', 'style'];
/** 설정은 한 벌: 캐릭터 집의 값을 페르소나 집에도 맞춰 둔다(그림을 뽑을 때는 각 집의 값을 읽으므로) */
function syncShared() { const a = peekHouse('char'), b = peekHouse('user'); if (a && b) for (const k of SHARED_SET) b.settings[k] = a.settings[k]; }
function setValue(scope, key, raw) {
    const h = house();
    let v = raw;
    if (BOOL_KEYS.has(key)) v = raw === 'true' || raw === true;
    if (key === 'injectDepth' || key === 'naiSteps' || key === 'naiScale') v = Math.max(0, Number(raw) || 0);
    if (typeof v === 'string') v = v.trim();
    if (scope === 'c') {                                 // 이야기 속 시간
        const c = ensureClock(); if (!c) return;
        if (key === 'mode') { if (v !== 'real' && !c.date) c.date = today(); c.mode = v; }   // 직접 입력으로 바꿀 때는 지금 보이던 날짜에서 시작
        else if (key === 'date') c.date = /^\d{4,}-\d{2}-\d{2}$/.test(v) ? v : '';
        else if (key === 'time') c.time = /^\d{2}:\d{2}$/.test(v) ? v : '';
        chatClock.key = null; syncToday();
    }
    else if (scope === 'hc' || scope === 'hu') { const hh = rawHouse(scope === 'hu' ? userWho() : charWho()); if (hh) hh.settings[key] = v; }   // 사람마다 따로: 생김새, 어떤 집
    else if (scope === 'h') { const hh = rawHouse(charWho()); if (hh) hh.settings[key] = v; syncShared(); }   // 방 구도·덧붙일 그림체는 두 집이 같이 쓴다
    else if (scope === 'fx') S.fixed[key] = v || FIXED_DEFAULTS[key];
    else S[key] = v;
    save();
}

/* ───────── 그리기 ───────── */
function render() {
    if (!$root) return;
    applyTheme();
    const main = $root.find('.ah-main')[0];
    const ch = subj(), h = house();
    const top = main.scrollTop;
    $root.find('.ah-tabs .ah-btn').each((_, el) => { el.classList.toggle('ah-sel', el.dataset.tab === st.tab); });
    $root.find('.ah-nav').toggle(!!h);
    $root.toggleClass('ah-onhero', !!h && st.tab === 'home' && !st.page);
    if (!h) { main.innerHTML = `<div class="ah-empty">${ctx().groupId ? '그룹 채팅에서는 집을 열 수 없어요.<br>캐릭터 한 명과의 채팅에서 열어 주세요.' : '캐릭터를 먼저 골라 주세요.<br>고른 캐릭터의 집이 열려요.'}</div>`; return; }
    const active = document.activeElement;
    if (active && main.contains(active) && active.matches('textarea, input') && active.value && !st.force) return;   // 밥을 적는 중이면 다시 그리지 않는다
    main.innerHTML = st.tab === 'set' ? (st.sub === 'saves' ? savesHtml() : setHtml(h, ch)) : st.tab === 'diary' ? diaryHtml(h, ch) : st.tab === 'album' ? albumHtml(h) : st.page ? pageHtml(h, ch) : homeHtml(h, ch);
    main.scrollTop = top;
}
function shortDate(x) { const [y, m, d] = sday(x).split('-').map(Number); return (y !== Number(today().slice(0, 4)) ? y + '.' : '') + m + '.' + d; }
function applyTheme() {
    let t = S.theme;
    if (t !== 'light' && t !== 'dark') {
        const m = getComputedStyle(document.body).color.match(/[\d.]+/g) || [200, 200, 200];
        t = (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 128 ? 'dark' : 'light';   // 글자가 밝으면 어두운 테마
    }
    document.body.dataset.ahTheme = t;
}

/* ───────── 시트 ───────── */
const OPENERS = new Set(['genEntry', 'shopAdd', 'remarkView', 'saveOpen', 'regen', 'add', 'refSheet', 'memoToday', 'addItem', 'addMeal', 'addDate', 'outfit', 'item', 'shot', 'gen', 'editItem', 'meal', 'memo']);
let sheetStack = [];   // 지나온 시트들(다시 열 때 쓸 동작)
let curAct = null;     // 지금 시트를 열고 있는 동작
let goingBack = false;
function sheetWrap(html) {
    // 어느 깊이의 창이든 위쪽 줄에 ×가 있다(스크롤해도 붙어 있음). 한 단계 더 들어간 창에는 뒤로도.
    return `<div class="ah-sheetbar">${sheetStack.length ? '<div role="button" tabindex="0" class="ah-backrow" data-act="backSheet">‹ 뒤로</div>' : '<span></span>'}<div role="button" tabindex="0" class="ah-btn ah-round ah-sx" data-act="closeSheet" title="닫기" aria-label="닫기">×</div></div>` + html + SHEET_CLOSE;
}
function openSheet(html, key = null, origin = null) {
    const prev = sheet;
    if (!html) { closeSheet(); return null; }
    if (!goingBack) {
        if (curAct?.fromSheet && prev?.origin) sheetStack.push(prev.origin);   // 시트에서 한 단계 더 들어감
        else if (curAct && !curAct.fromSheet) sheetStack = [];                 // 메인 화면에서 새로 엶
    }
    const mine = origin || (curAct ? { name: curAct.name, data: curAct.data } : prev?.origin || null);
    curAct = null;
    dropSheet();
    const c = ctx();
    const el = document.createElement('div');
    el.className = 'ah-root ah-sheet';
    el.id = 'athome_sheet';                              // 테마의 !important 규칙을 이기려고 id로 무게를 싣는다(style.css)
    el.innerHTML = sheetWrap(html);
    wire(el);
    const popup = new c.Popup(el, c.POPUP_TYPE.TEXT, '', { okButton: false, cancelButton: false, allowVerticalScrolling: true, onClose: () => { if (sheet?.el === el) { sheet = null; sheetStack = []; } } });
    sheet = { el, popup, key, origin: mine };
    popup.show();
    setTimeout(() => { const f = document.activeElement; if (f && el.contains(f) && f.matches('[role="button"]')) f.blur(); }, 0);
    // 마우스로 쓰는 화면에서는 첫 입력칸에 커서를 둔다(폰에서는 키보드가 화면을 가리므로 두지 않는다)
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) setTimeout(() => { const t = el.querySelector('textarea.ah-in:not([name="prompt"]), input.ah-in:not([type="file"])'); if (t && !t.value && sheet?.el === el) t.focus({ preventScroll: true }); }, 60);   // 첫 버튼에 초점 테두리가 생겨 선택된 것처럼 보이지 않게
    return el;
}
const SHEET_CLOSE = '<div role="button" tabindex="0" class="ah-opt ah-quiet" data-act="closeSheet">닫기</div>';
function dropSheet() {
    const s2 = sheet; sheet = null;
    if (s2) { try { s2.popup.complete(ctx().POPUP_RESULT.AFFIRMATIVE); } catch { /* 이미 닫힘 */ } }
}
function closeSheet() { dropSheet(); sheetStack = []; }
async function backSheet() {
    const o = sheetStack.pop();
    if (!o) return closeSheet();
    goingBack = true;
    try { await act(o.name, { dataset: o.data }, false); } finally { goingBack = false; }
}
function refreshSheet() {
    if (!sheet?.key) return;
    const h = house();
    if (!h) return;
    const [type, id] = sheet.key;
    const html = type === 'item' ? itemSheetHtml(h, id) : type === 'shot' ? shotSheetHtml(h, id) : null;
    if (html) sheet.el.innerHTML = sheetWrap(html);
}
function val(name) { return sheet?.el.querySelector(`[name="${name}"]`)?.value?.trim() ?? ''; }
function chipVals(name) { return [...(sheet?.el.querySelectorAll(`[data-group="${name}"] .ah-sel`) || [])].map(e => e.dataset.val); }
const PICK_MAX = 8;
/** 옷·물건을 고르는 칩 목록. 8개가 넘으면 고른 것과 최근에 넣은 것만 먼저 보이고, 종류로 거르거나 전부 펼칠 수 있다 */
function pickHtml(group, items, sel = []) {
    const lab = it => esc(it.name) + (it.image ? ' ●' : '');
    const chip = (it, hide) => btn('chip', lab(it), `ah-chip ${sel.includes(it.id) ? 'ah-sel' : ''} ${hide ? 'ah-gone' : ''}`, `data-val="${esc(it.id)}" data-cat="${esc(it.category || '기타')}"`);
    if (items.length <= PICK_MAX) return `<div class="ah-chips" data-group="${group}" data-multi="1">${items.map(it => chip(it, false)).join('')}</div>`;
    const order = [...items].sort((a, b) => (sel.includes(b.id) - sel.includes(a.id)) || ((b.created_at || 0) - (a.created_at || 0)));
    const shown = Math.max(PICK_MAX, sel.length);
    const cats = [...new Set(items.map(it => it.category || '기타'))];
    return `<div class="ah-pick"><div class="ah-tchips ah-pickcats">${btn('pickCat', '최근', 'ah-link ah-sel', 'data-cat="*"')}${cats.map(c => btn('pickCat', `${esc(c)} ${items.filter(it => (it.category || '기타') === c).length}`, 'ah-link', `data-cat="${esc(c)}"`)).join('')}${btn('pickCat', `전부 ${items.length}`, 'ah-link', 'data-cat=""')}</div>
        <div class="ah-chips" data-group="${group}" data-multi="1">${order.map((it, n) => chip(it, n >= shown)).join('')}</div></div>`;
}
function chipsHtml(group, opts, sel, multi = false) {
    return `<div class="ah-chips" data-group="${group}" ${multi ? 'data-multi="1"' : ''}>${opts.map(([v, label]) => btn('chip', esc(label), `ah-chip ${[].concat(sel).includes(v) ? 'ah-sel' : ''}`, `data-val="${esc(v)}"`)).join('')}</div>`;
}
async function confirmAsk(msg, ok = '지우기') {
    const c = ctx();
    return (await c.callGenericPopup(msg, c.POPUP_TYPE.CONFIRM, '', { okButton: ok, cancelButton: '취소' })) === c.POPUP_RESULT.AFFIRMATIVE;
}

function refSheetHtml() {
    const row = key => { const n = faces(null, key).length; return `<div class="ah-setcard"><h4>${esc(whoName(key))}</h4><div class="ah-dim">${n ? `지금 ${n}장 (최대 4장까지 씀)` : '아직 없어요'}</div>
        <div class="ah-row ah-wrap">${btn('refUpload', `${icon('fa-upload')} 사진 올리기`, 'ah-pill ah-dark', `data-who="${key}"`)}${btn('avatarRef', `${icon('fa-user')} 아바타 쓰기`, 'ah-pill ah-soft', `data-who="${key}"`)}${btn('faceGen', `${icon('fa-wand-magic-sparkles')} 시트 기반으로 만들기`, 'ah-pill ah-soft', `data-who="${key}"`)}</div></div>`; };
    return `<h3>기준 사진</h3><div class="ah-dim">얼굴이 잘 보이는 사진을 넣어 두면, 사진을 만들 때 같이 보내서 그 얼굴에 맞춰 그려요. 둘이 같이 뽑으려면 양쪽 다 넣어 주세요. 사진이 없으면 "시트 기반으로 만들기"로 캐릭터 시트(페르소나 시트)에서 증명사진처럼 한 장 뽑을 수 있어요.</div>${row('char')}${row('user')}`;
}
function itemFormHtml(coll, it = null) {
    const def = COLLS[coll];
    return `<h3>${it ? '고치기' : def.add}</h3>
        <label>이름<input class="ah-in" name="name" value="${esc(it?.name)}"></label>
        <span class="ah-lbl">종류</span>${chipsHtml('category', def.cats.map(c => [c, c]), it?.category || def.cats[0])}
        ${coll === 'room' ? `<label>놓는 자리<input class="ah-in" name="spot" value="${esc(it?.spot)}"></label>` : ''}
        <label>메모<textarea class="ah-in" name="note" rows="2">${esc(it?.note)}</textarea></label>
        ${it ? '' : `<div class="ah-row">${btn('formPhoto', `${icon('fa-upload')} 사진 올리기`, 'ah-pill')}<span class="ah-dim" data-photo-state>사진 없음</span></div>`}
        ${btn(it ? 'saveItemEdit' : 'saveItem', it ? '저장' : '넣기', 'ah-yes ah-wide', `data-coll="${coll}" data-id="${it?.id || ''}"`)}`;
}
function itemSheetHtml(h, id) {
    const f = findItem(h, id);
    if (!f) return null;
    const { it, coll } = f; const ch = subj();
    return `<h3>${esc(it.name)}</h3>
        ${it.image ? `<img class="ah-full" src="${src(it.image)}" alt="">` : ''}
        <div class="ah-dim">${COLLS[coll].title} · ${esc(it.category || '기타')}${it.author ? ' · ' + esc(it.author) : ''}${it.spot ? ' · ' + esc(it.spot) : ''} · ${sday(it)}${it.removed_at ? ` · ${it.removed_sd || dayOf(it.removed_at)}에 치움` : ''}</div>
        ${it.note ? `<div class="ah-big">${esc(it.note)}</div>` : ''}
        ${replyHtml(it, ch?.name || '')}
        <div class="ah-row ah-wrap">
            ${btn('editItem', `${icon('fa-pen')} 고치기`, 'ah-pill', `data-id="${id}"`)}
            ${btn('itemPhoto', `${icon('fa-upload')} 사진 ${it.image ? '바꾸기' : '올리기'}`, 'ah-pill', `data-id="${id}"`)}
            ${btn('gen', `${icon('fa-wand-magic-sparkles')} 그림으로 뽑기`, 'ah-pill', `data-kind="item" data-id="${id}"`)}
            ${it.reply ? btn('delReply', `${icon('fa-comment-slash')} 한마디 지우기`, 'ah-pill', `data-id="${id}"`) : S.remark && !st.busy.has(id) ? btn('reRemark', `${icon('fa-comment')} 한마디 받기`, 'ah-pill', `data-id="${id}" data-coll="${coll}"`) : ''}
            ${btn('toggleRemove', it.removed_at ? `${icon('fa-rotate-left')} 다시 들이기` : `${icon('fa-box-archive')} 치우기`, 'ah-pill', `data-id="${id}"`)}
        </div>
        <div class="ah-opt ah-warn" role="button" tabindex="0" data-act="delItem" data-id="${id}">완전히 지우기</div>`;
}
function mealFormHtml() {
    return `<h3>밥</h3>
        <label>무슨 밥<textarea class="ah-in" name="text" rows="2"></textarea></label>
        <div class="ah-row">${btn('formPhoto', `${icon('fa-upload')} 사진 올리기`, 'ah-pill')}<span class="ah-dim" data-photo-state>사진 없음</span></div>
        <span class="ah-lbl">어떻게</span>${chipsHtml('together', [['0', '혼자'], ['1', '같이 먹었다']], '0')}
        ${btn('saveMeal', '남기기', 'ah-yes ah-wide')}`;
}
function outfitFormHtml(h) {
    const o = todayOutfit(h);
    const items = h.wardrobe.filter(here);
    const title = `${esc(subj().name)}의 오늘 차림`;
    if (!items.length) return `<h3>${title}</h3><div class="ah-empty">옷장이 비어 있어요.<br>먼저 옷을 넣어 주세요.</div>`;
    return `<h3>${title}</h3>${pickHtml('items', items, o?.item_ids || [])}
        <label>메모<input class="ah-in" name="note" value="${esc(o?.note)}"></label>
        ${btn('saveOutfit', '이 차림으로', 'ah-yes ah-wide')}`;
}
function dateFormHtml() {
    return `<h3>기념일</h3><label>날짜<input class="ah-in" type="date" name="date" value="${st.tab === 'diary' ? st.date : today()}"></label>
        <label>이름<input class="ah-in" name="title"></label>
        <span class="ah-lbl">반복</span>${chipsHtml('yearly', [['1', '해마다'], ['0', '이 날만']], '1')}
        ${btn('saveDate', '달력에 표시', 'ah-yes ah-wide')}`;
}
function genFormHtml(h, kind, id) {
    const provider = S.provider === 'nai' ? `NovelAI · ${S.naiModel}` : S.provider === 'gemini' ? `Gemini · ${S.geminiModel}` : S.provider === 'compat' ? `OpenAI 호환 · ${S.compatModel || '모델 없음'}` : S.provider === 'st' ? '실리태번 이미지 생성 확장' : `OpenAI · ${S.openaiModel}`;
    const hasKey = S.provider === 'nai' ? true : S.provider === 'gemini' ? !!S.geminiKey : S.provider === 'compat' ? !!S.compatBase : S.provider === 'st' ? true : !!S.openaiKey;
    const fc = faces(h).length;
    let body = '';
    if (kind === 'outfit') {
        const items = h.wardrobe.filter(here);
        if (!items.length) return '<h3>입은 모습 뽑기</h3><div class="ah-empty">옷장이 비어 있어요.<br>먼저 옷을 넣어 주세요.</div>';
        body = `<span class="ah-lbl">입힐 옷 (●는 사진이 있어서 참고로 보냄)</span>${chipsHtml('items', items.map(it => [it.id, it.name + (it.image ? ' ●' : '')]), todayOutfit(h)?.item_ids || [], true)}
            <label>장면 (비워도 됨)<textarea class="ah-in" name="note" rows="2"></textarea></label>`;
    } else if (kind === 'room') {
        body = `<div class="ah-dim">지금 방에 있는 것 ${h.room.filter(here).length}개만 그려요(사진 있는 것 ${h.room.filter(it => here(it) && it.image).length}개는 사진을 참고로 보냄). 구도: <b>${(VIEWS[h.settings.roomView] || VIEWS.wide)[0]}</b> · ${ROOM_SIZES[h.settings.roomSize]?.[0] || '가로'}${h.settings.roomKeep && latest(h, 'room') ? ' · 이전 방 그림을 이어 그림' : ''}</div>
            <div class="ah-row">${btn('pic', `${icon('fa-sliders')} 구도 바꾸기`, 'ah-pill')}</div>
            <label>더할 말 (비워도 됨)<textarea class="ah-in" name="note" rows="2"></textarea></label>`;
    } else if (kind === 'item') {
        body = `<div class="ah-dim">「${esc(findItem(h, id)?.it?.name)}」 하나만 그려서 이 물건의 사진으로 붙여요.${findItem(h, id)?.it?.image ? ' 지금 붙어 있는 사진을 참고로 보내요.' : ''}</div>
            <label>더할 말 (비워도 됨)<textarea class="ah-in" name="note" rows="2"></textarea></label>`;
    } else if (kind === 'edit') {
        body = `<label>무엇을 바꿀까요<textarea class="ah-in" name="note" rows="2"></textarea></label>`;
    } else {
        const pre = st.genPreset || {};
        const cast0 = pre.cast || st.who;
        const inCast = (k, c) => c === 'both' || c === k;
        const wearRow = k => {
            const hh = peekHouse(k); const items = hh ? hh.wardrobe.filter(here) : [];
            const sel = hh ? (todayOutfit(hh)?.item_ids || []) : [];
            return `<div data-for="${k}" class="${inCast(k, cast0) ? '' : 'ah-gone'}"><span class="ah-lbl">${esc(whoName(k))}의 옷${sel.length ? ' (오늘 차림이 골라져 있어요)' : ''}</span>
                ${items.length ? pickHtml('wear_' + k, items, sel) : '<div class="ah-dim">옷장이 비어 있어요. 시트에 적힌 차림으로 그려요.</div>'}</div>`;
        };
        const thingRows = ['char', 'user'].map(k => { const hh = peekHouse(k); return [k, hh ? [...hh.books, ...hh.room].filter(here) : []]; }).filter(r => r[1].length);
        body = `<span class="ah-lbl">누가</span>${chipsHtml('cast', [['char', whoName('char')], ['user', whoName('user')], ['both', '둘 다'], ['none', '사람 없이']], cast0)}
            <div class="ah-dim">기준 사진: ${esc(whoName('char'))} ${faces(null, 'char').length}장 · ${esc(whoName('user'))} ${faces(null, 'user').length}장. 없는 쪽은 글 묘사로만 그려요.</div>
            ${wearRow('char')}${wearRow('user')}
            <label>한 일 · 장면 (사람이 나오면 비워도 됨)<textarea class="ah-in" name="note" rows="3">${esc(pre.note)}</textarea></label>
            <div class="ah-dim ah-entrynote ${pre.id ? '' : 'ah-gone'}">일기에 남긴 기록으로 그려요. 붙인 사진이 있으면 ${refsOk() ? '참고로 같이 보내고' : '이 API로는 보내지 못하고'}, 뽑은 사진은 그 기록에 붙어요.</div>
            ${thingRows.map(([k, list]) => `<span class="ah-lbl">${esc(whoName(k))}의 물건·가구 (●는 사진을 참고로 보냄)</span>${pickHtml('items', list, [])}`).join('')}
            <span class="ah-lbl">어디서</span>${chipsHtml('place', [['', '적은 대로'], ['char', `${whoName('char')}의 집`], ['user', `${whoName('user')}의 집`]], '')}
            <span class="ah-lbl">모양</span>${chipsHtml('size', Object.entries(FREE_SIZES).map(([k, v]) => [k, v[0]]), cast0 === 'both' ? '1024x1024' : '1024x1536')}
            ${chipsHtml('frame', [['', '구도는 알아서'], ['full', '전신 (옷이 다 보이게)']], pre.frame || '')}`;
    }
    const titles = { outfit: '입은 모습 뽑기', room: '방 그림 뽑기', item: '물건 그림 뽑기', edit: '고쳐 뽑기', free: '사진 만들기' };
    return `<h3>${titles[kind]}</h3>${body}
        
        <details class="ah-past"><summary data-act="dry" data-kind="${kind}" data-id="${id || ''}">프롬프트 보기 · 고치기</summary><textarea class="ah-in" name="prompt" rows="6" placeholder="열면 지금 내용으로 프롬프트를 만들어 보여 줘요. 여기 적힌 글은 그대로 보냅니다."></textarea></details>
        <div class="ah-dim">${S.writer && kind !== 'edit' ? '고정 프롬프트(시점·화질) 뒤에, 모델이 캐릭터 시트를 읽고 쓴 묘사를 붙여서 보내요. ' : ''}${esc(provider)} · 누를 때마다 API 요금이 나가요.${refsOk() ? '' : ' 이 API로는 참고 사진을 보내지 않고 글로만 그려요.'}${hasKey ? '' : ' <b>API 키가 아직 없어요 (아래 설정 탭).</b>'}</div>
        ${btn('runGen', '뽑기', 'ah-yes ah-wide', `data-kind="${kind}" data-id="${id || ''}"`)}`;
}
function regenOptions(e) {
    const g = e.gen || { kind: ['outfit', 'room', 'item'].includes(e.kind) ? e.kind : 'free', item_ids: e.item_ids || [], note: e.caption || '' };
    const o = { ...g, fresh: true };
    delete o.base_id;                                   // 고쳐 뽑은 그림도 다시 뽑을 때는 바탕 그림을 쓰지 않는다
    if (o.kind === 'free' && !o.note && !['char', 'user', 'both'].includes(o.cast)) o.note = e.caption || 'the same scene';
    delete o.entry_id;
    return o;
}
function regenFormHtml(h, e) {
    let n = 0;
    try { n = buildJob(h, regenOptions(e)).refs.length; } catch { /* 옷이 지워진 경우 등 */ }
    return `<h3>다시 뽑기</h3><div class="ah-dim">같은 재료로 새로 써서 뽑아요. 지난번과 다른 ${isPeople(e) ? '순간·시선·구도' : e.kind === 'room' ? '빛·시간·자리' : '모습'}로 나오게 해요. 이전 그림은 참고로 보내지 않아요.</div>
        ${btn('runRegen', '새로 써서 다시 뽑기', 'ah-yes ah-wide', `data-id="${e.id}" data-fresh="1"`)}
        <details class="ah-past"><summary>지난번 프롬프트 그대로(또는 고쳐서) 뽑기</summary>
            <div class="ah-dim">같은 글을 그대로 보내면 비슷한 그림이 나와요. 고칠 곳만 고쳐서 보낼 때 쓰세요.</div>
            <textarea class="ah-in" name="prompt" rows="10">${esc(e.prompt)}</textarea>
            ${btn('runRegen', '이 프롬프트로 뽑기', 'ah-pill', `data-id="${e.id}"`)}</details>
        <div class="ah-dim">같이 보내는 참고 사진 ${n}장(기준 사진과 옷·가구·물건 사진만). 새 그림은 앨범에 따로 들어가고, 지금 그림은 그대로 남아요. 누를 때마다 API 요금이 나가요.</div>`;
}
function shotSheetHtml(h, id) {
    const e = h.album.find(x => x.id === id);
    if (!e) return null;
    if (e.status === 'pending') return `<h3>뽑는 중</h3><div class="ah-dim">보통 30초에서 2분쯤 걸려요. 닫아도 계속 뽑아요. 다만 새로고침하거나 이 탭을 닫으면 끊기니, 끝날 때까지 실리태번을 열어 두세요.</div>${btn('delShot', '취소하고 지우기', 'ah-pill', `data-id="${id}"`)}`;
    if (e.status === 'failed') return `<h3>뽑지 못했어요</h3><div class="ah-big">${esc(e.error)}</div><details class="ah-past"><summary>보낸 프롬프트</summary><div class="ah-dim">${esc(e.prompt)}</div></details>${btn('delShot', `${icon('fa-trash')} 지우기`, 'ah-pill', `data-id="${id}"`)}`;
    return `<img class="ah-full" src="${src(e.file)}" alt="">
        <span class="ah-lbl">누구 사진</span>${`<div class="ah-chips">${['char', 'user', 'both'].map(k => btn('shotWho', esc(whoName(k)), `ah-chip ${whoOf(e) === k ? 'ah-sel' : ''}`, `data-id="${id}" data-val="${k}"`)).join('')}</div>`}
        <label>제목<input class="ah-in" name="caption" data-shot="${id}" value="${esc(e.caption)}"></label>
        <label>태그 (쉼표로 구분)<input class="ah-in" data-shottags="${id}" value="${esc(tagsOf(h, e).join(', '))}"></label>
        <label>무슨 사진인지 (AI가 읽는 설명)<textarea class="ah-in" rows="2" data-shotdesc="${id}">${esc(e.desc)}</textarea></label>
        <div class="ah-dim">${KINDS[e.kind] || ''} · ${sday(e)}</div>
        <div class="ah-row ah-wrap">
            ${btn('fav', `${icon('fa-star')} ${e.favorite ? '즐겨찾기 빼기' : '즐겨찾기'}`, `ah-pill ${e.favorite ? 'ah-sel' : ''}`, `data-id="${id}"`)}
            ${btn('ref', `${icon('fa-user')} ${e.reference ? '기준 사진 해제' : '기준 사진으로'}`, `ah-pill ${e.reference ? 'ah-sel' : ''}`, `data-id="${id}"`)}
            <a class="ah-btn ah-pill" data-act="saveShot" data-id="${id}" href="${src(e.file)}" download="${esc(dlName(e))}">${icon('fa-download')} 저장하기</a>
            ${e.source === 'generated' ? btn('regen', `${icon('fa-rotate')} 다시 뽑기`, 'ah-pill', `data-id="${id}"`) : ''}
            ${btn('gen', `${icon('fa-wand-magic-sparkles')} 고쳐 뽑기`, 'ah-pill', `data-kind="edit" data-id="${id}"`)}
        </div>
        ${e.prompt ? `<details class="ah-past"><summary>보낸 프롬프트</summary><div class="ah-dim">${esc(e.prompt)}</div></details>` : ''}
        <div class="ah-opt ah-warn" role="button" tabindex="0" data-act="delShot" data-id="${id}">이 사진 지우기</div>`;
}
function filesOf(houses) { return houses.filter(Boolean).flatMap(h => [...(h.album || []).map(e => e.file), ...(h.meals || []).flatMap(m => [m.photo, m.ref]), ...Object.keys(COLLS).flatMap(c => (h[c] || []).map(x => x.image))]).filter(Boolean); }
function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function dlName(e) {
    const ext = (/\.(\w+)$/.exec(e.file || '') || [0, 'png'])[1];
    return `athome-${(e.caption || KINDS[e.kind] || 'photo').replace(/[^0-9A-Za-z가-힣]+/g, '_').slice(0, 30)}-${sday(e)}.${ext}`;
}
/* ───────── 동작 ───────── */
let formPhoto = null;   // 폼에 붙여 둔 사진(base64)
async function act(name, el, fromSheet = false) {
    const d = el.dataset;
    if (d.who && name === 'outfit' && d.who !== st.who) st.who = d.who === 'user' ? 'user' : 'char';   // 일기에서 고른 쪽의 옷장으로
    const h = house(); const ch = subj();
    if (name === 'backSheet') return backSheet();
    if (!goingBack) curAct = OPENERS.has(name) ? { name, data: { ...d }, fromSheet } : null;
    if (name === 'pickCat') {                            // 종류로 거르기: 고른 것은 늘 보인다
        const w = el.closest('.ah-pick'); const cat = d.cat;
        const chips = [...w.querySelectorAll('.ah-chip')];
        chips.forEach((c, n) => c.classList.toggle('ah-gone', !(c.classList.contains('ah-sel') || (cat === '*' ? n < PICK_MAX : cat === '' || c.dataset.cat === cat))));
        w.querySelectorAll('[data-act="pickCat"]').forEach(x => x.classList.toggle('ah-sel', x === el));
        return;
    }
    if (name === 'chip') {
        const g = el.parentElement;
        if (g.dataset.multi) el.classList.toggle('ah-sel');
        else g.querySelectorAll('.ah-chip').forEach(x => x.classList.toggle('ah-sel', x === el));
        if (g.dataset.group === 'cast') g.parentElement.querySelectorAll('[data-for]').forEach(x => x.classList.toggle('ah-gone', !(d.val === 'both' || d.val === x.dataset.for)));   // 나오는 사람의 옷만 보인다
        return;
    }
    if (name === 'close') { mainPopup?.complete(ctx().POPUP_RESULT.AFFIRMATIVE); return; }
    if (name === 'closeSheet') { closeSheet(); return; }
    if (!h) return;
    switch (name) {
        case 'tab': st.sub = null; if (d.tab === 'album' && st.tab !== 'album') st.albumWho = st.who; st.tab = d.tab; st.page = null; toTop(); break;
        case 'albumWho': st.albumWho = d.val; break;
        case 'refSheet': openSheet(refSheetHtml()); return;
        case 'remarkView': { const lr = lastReply(rawHouse(charWho())); if (lr) openSheet(`<h3>${esc(charWho().name)}의 한마디</h3><div class="ah-reply"><b>${esc(aboutOf(h, lr.x, lr.coll))}</b>${esc(lr.x.reply)}</div>`); return; }
        case 'mealWho': st.mealWho = d.val; keepMeal(); return;
        case 'shotWho': { const e = h.album.find(x => x.id === d.id); if (e) { e.who = d.val; save(); refreshSheet(); } break; }
        case 'setMealWho': { const m = h.meals.find(x => x.id === d.id); if (m) { m.who = d.val; m.together = d.val === 'both'; save(); closeSheet(); } break; }
        case 'page': st.page = d.coll; toTop(); break;
        case 'back': st.page = null; toTop(); break;
        case 'filter': st.filter = d.f; break;
        case 'cal': st.cal = !st.cal; break;
        case 'date': st.date = d.date; break;
        case 'day': st.date = shiftDate(st.date, Number(d.n)); break;
        case 'month': { const [y, m] = st.date.split('-').map(Number); st.date = dayOf(mkDate(y, m - 1 + Number(d.n), 1).getTime()); break; }
        case 'startSkip': h.settings.noStart = true; save(); break;
        case 'goMeal': closeSheet(); st.tab = 'diary'; st.page = null; st.date = today(); render(); setTimeout(() => $root.find('#ah_meal').trigger('focus'), 60); return;
        case 'mealPhoto': { if (formPhoto) formPhoto = null; else formPhoto = await pickPhoto(); keepMeal(); return; }
        case 'mealType': st.mealType = d.val; keepMeal(); return;
        case 'photoKeep': st.photoKeep = d.val === '1'; keepMeal(); return;
        case 'mealGo': {
            const ta = $root.find('#ah_meal')[0]; const text = clip(ta?.value, 500);
            if (!text && !formPhoto) return toast('warning', '무엇을 했는지 적거나 사진을 붙여 주세요');
            const mwho = st.mealWho || st.who;
            const m = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, text, type: st.mealType, photo: null, ref: null, shot: null, who: mwho, together: mwho === 'both', reply: null, reply_at: null };
            try { if (formPhoto) { const p2 = await uploadB64(formPhoto, 'jpg', m.id); if (st.photoKeep) m.photo = p2; else m.ref = p2; } } catch (e) { toast('error', e.message + ' 적은 글과 사진은 그대로 있어요. 다시 눌러 주세요.'); return; }
            formPhoto = null; st.photoKeep = true; st.mealType = 'etc'; if (ta) ta.value = '';
            h.meals.push(m); save(); render(); askRemark('meals', m.id); return;
        }
        case 'fromChat': {
            if (st.drafting) return;
            const c = ctx();
            const recent = (c.chat || []).filter(x => !x.is_system && x.mes).slice(-12).map(x => `${x.is_user ? '{{user}}' : '{{char}}'}: ${clip(String(x.mes).replace(/<[^>]+>/g, ' '), 700)}`).join('\n');
            if (!recent) return toast('info', '아직 채팅 내용이 없어요.');
            st.drafting = true; keepMeal();
            try {
                const sys = 'You turn a roleplay chat into one short diary entry about what the two of them did. Output one JSON object and nothing else.';
                const prompt = c.substituteParams([`<recent_chat>\n${recent}\n</recent_chat>`, '<request>',
                    'Summarise what {{char}} and {{user}} actually did in this stretch of the story, as a diary entry of one or two plain sentences. Only things that happened; no feelings that were not shown, no inventions.',
                    'JSON shape: {"text": "", "who": "char|user|both", "type": "meal|date|shop|out|home|etc"}. "who" is who did it; "type" is the closest kind.',
                    `Write "text" in ${S.remarkLang === 'en' ? 'English' : 'Korean'}. Use the names {{char}} and {{user}} literally if needed.`, '</request>'].join('\n'));
                const data = parseJson(await callModel(sys, prompt, 400, 'work'));
                const text = clip(c.substituteParams(String(data.text || '')), 500);
                if (!text) throw new Error('empty');
                if (['char', 'user', 'both'].includes(data.who)) st.mealWho = data.who;
                if (data.type in TYPES) st.mealType = data.type;
                st.drafting = false; $root.find('#ah_meal').val(''); st.force = true; render(); st.force = false; $root.find('#ah_meal').val(text).trigger('focus');
            } catch (e) { console.warn('[Snap Diary] 채팅에서 가져오기 실패', e); st.drafting = false; keepMeal(); toast('warning', '채팅에서 가져오지 못했어요. 모델 연결을 확인해 주세요.'); }
            return;
        }
        case 'meal': {
            const m = h.meals.find(x => x.id === d.id);
            if (!m) return;
            const pic = h.album.find(x => x.id === m.shot && x.file);
            openSheet(`<h3>${esc(m.text || '사진으로 남긴 기록')}</h3>
                ${pic ? `<img class="ah-full" src="${src(pic.file)}" alt="" role="button" data-act="shot" data-id="${pic.id}">` : ''}${m.photo ? `<img class="ah-full" src="${src(m.photo)}" alt="">` : ''}
                ${m.ref ? `<div class="ah-crow"><span class="ah-thumb"><img src="${src(m.ref)}" alt=""></span><span class="ah-dim">사진 만들 때 참고로만 쓰는 사진</span></div>` : ''}
                ${replyHtml(m, charWho().name)}
                <span class="ah-lbl">누가</span><div class="ah-chips">${['char', 'user', 'both'].map(k => btn('setMealWho', esc(whoName(k)), `ah-chip ${whoMeal(m) === k ? 'ah-sel' : ''}`, `data-id="${m.id}" data-val="${k}"`)).join('')}</div>
                <span class="ah-lbl">무엇을</span><div class="ah-chips">${Object.entries(TYPES).map(([k, v]) => btn('setMealType', v[0], `ah-chip ${typeOf(m) === k ? 'ah-sel' : ''}`, `data-id="${m.id}" data-val="${k}"`)).join('')}</div>
                ${btn('genEntry', '이 내용으로 사진 만들기', 'ah-yes ah-wide', `data-id="${m.id}"`)}
                ${typeOf(m) === 'shop' ? btn('shopAdd', '산 것을 집에 넣기', 'ah-no ah-wide', `data-id="${m.id}"`) : ''}
                <div class="ah-opt ah-warn" role="button" tabindex="0" data-act="delMeal" data-id="${m.id}">이 기록 지우기</div>`, ['meal', m.id]);
            return;
        }
        case 'setMealType': { const m = h.meals.find(x => x.id === d.id); if (m) { m.type = d.val; save(); closeSheet(); } break; }
        case 'shopAdd': openSheet(`<h3>산 것을 집에 넣기</h3><div class="ah-dim">지금 보고 있는 집(${esc(subj().name)}의 집)에 들어가요. 어디에 넣을지 골라 주세요.</div><div class="ah-qa">
            <div role="button" tabindex="0" class="ah-qa-b" data-act="addItem" data-coll="wardrobe"><b>옷</b><span>옷장에 넣기</span></div><div role="button" tabindex="0" class="ah-qa-b" data-act="addItem" data-coll="room"><b>가구</b><span>방에 들이기</span></div>
            <div role="button" tabindex="0" class="ah-qa-b ah-qwide" data-act="addItem" data-coll="books"><b>물건</b><span>책, 잡화, 소지품</span></div></div>`); return;
        case 'memoToday': st.date = today(); // 그대로 메모 시트를 연다
        // falls through
        case 'memo': { const rec = h.days.find(x => x.date === st.date) || {}; openSheet(`<h3>${dateLabel(st.date)} 메모</h3>${rec.char ? `<div class="ah-reply"><b>${esc(ch.name)}</b>${esc(rec.char)}</div>` : ''}<textarea class="ah-in" name="memo" rows="3">${esc(rec.note)}</textarea><div class="ah-rowbtn">${ch.isUser ? '' : btn('dayLine', `${esc(ch.name)}의 한 줄 ${rec.char ? '다시 ' : ''}받기`, 'ah-no')}${btn('saveMemo', '저장', 'ah-yes')}</div>`); return; }
        case 'saveMemo': { const rec = dayRec(h, st.date); rec.note = clip(val('memo'), 1000); if (!rec.note && !rec.char) h.days = h.days.filter(x => x !== rec); save(); closeSheet(); break; }
        case 'house': closeSheet(); st.tab = 'set'; st.page = null; toTop(); break;
        case 'pic': closeSheet(); st.tab = 'set'; st.page = null; render(); $root.find('#ah_sec_room')[0]?.scrollIntoView({ block: 'start' }); return;
        case 'seed': seedHouse(); return;
        case 'seedSkip': h.seeded = true; save(); break;
        case 'refUpload': {
            const w = d.who === 'user' ? userWho() : d.who === 'char' ? charWho() : ch;
            const b64 = await pickPhoto(); if (!b64) return;
            const e = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, file: null, kind: 'upload', source: 'uploaded', who: w.key, prompt: '', caption: `${w.name} 기준 사진`, tags: [w.name, '얼굴'], desc: `${w.name}'s face, used as the reference for drawing`, item_ids: [], status: 'done', error: null, reference: true, favorite: false };
            try { e.file = await uploadB64(b64, 'jpg', e.id); } catch (err) { return toast('error', err.message); }
            h.album.push(e); save(); toast('success', `${w.name}의 기준 사진으로 넣었어요`);
            st.force = true; render(); st.force = false; if (sheet?.origin?.name === 'refSheet') sheet.el.innerHTML = sheetWrap(refSheetHtml()); return;
        }
        case 'who': {
            if (d.who === st.who) return;
            await readPersona();
            st.who = d.who === 'user' ? 'user' : 'char'; st.page = null; closeSheet();
            rawHouse(subj()); syncShared();
            st.force = true; render(); st.force = false; if (st.tab !== 'set') toTop(); maybeSeed(); return;
        }
        case 'regen': { const e = h.album.find(x => x.id === d.id); if (e) openSheet(regenFormHtml(h, e)); return; }
        case 'runRegen': {
            const e = h.album.find(x => x.id === d.id); if (!e) return;
            const text = d.fresh ? '' : val('prompt');
            if (!d.fresh && !text) return toast('warning', '프롬프트가 비어 있어요');
            const kw = whoOf(e) === 'user' ? 'user' : whoOf(e) === 'char' ? 'char' : st.who;
            const back = st.who; st.who = kw;            // 그 그림 주인의 집 기준으로 참고 사진을 고른다
            const ok = startGenerate(d.fresh ? { ...regenOptions(e), again: { prev: e.desc || '' } } : { ...regenOptions(e), prompt: text });
            st.who = back;
            if (ok) { closeSheet(); render(); }
            return;
        }
        case 'saves': st.sub = 'saves'; toTop(); break;
        case 'setBack': st.sub = null; toTop(); break;
        case 'saveNew': {
            if (jobsBusy()) return;
            const e = saveStory();
            if (!e) return toast('info', '저장할 게 아직 없어요.');
            save(); st.force = true; render(); st.force = false;
            curAct = null; sheetStack = []; openSheet(saveSheetHtml(e), null, { name: 'saveOpen', data: { id: e.id } }); toast('success', `${pad(e.no)}번에 저장했어요. 제목과 메모를 적어 두세요.`); return;
        }
        case 'saveOpen': { const a = S.archive.find(x => x.id === d.id); if (a) openSheet(saveSheetHtml(a)); return; }
        case 'saveOver': {
            const a = S.archive.find(x => x.id === d.id); if (!a) return;
            if (jobsBusy()) return;
            if (!await confirmAsk(`${pad(a.no || 0)}번 「${esc(a.name)}」을(를) 지금 상태로 덮어쓸까요? 저장돼 있던 내용은 사라져요.`, '덮어쓰기')) return;
            const c = charWho(), u = userWho();
            const old = [a.char, a.user];
            Object.assign(a, { saved_at: Date.now(), owner: c.avatar, charName: c.name, userName: u.name, char: structuredClone(rawHouse(c)), user: peekHouse('user') ? structuredClone(rawHouse(u)) : null });
            save(); for (const f of filesOf(old)) dropFile(null, f);
            closeSheet(); toast('success', `${pad(a.no || 0)}번에 덮어썼어요`); st.force = true; render(); st.force = false; return;
        }
        case 'storyNew': {
            if (!storyHasStuff()) return toast('info', '지금 이야기가 이미 비어 있어요.');
            if (jobsBusy()) return;
            if (!await confirmAsk('지금 이야기를 새 칸에 저장하고, 두 집과 일기·앨범을 비워서 처음부터 시작할까요?', '새로 시작')) return;
            saveStory(`${charWho().name} × ${userWho().name} · 새로 시작하기 전`);
            S.houses[charWho().hkey] = newHouse(); S.houses[userWho().hkey] = newHouse();
            save(); st.page = null; toast('success', '저장하고 새 이야기를 열었어요'); st.force = true; render(); st.force = false; maybeSeed(); return;
        }
        case 'saveLoad': {
            const a = S.archive.find(x => x.id === d.id); if (!a) return;
            if (jobsBusy()) return;
            if (!await confirmAsk(`${pad(a.no || 0)}번 「${esc(a.name)}」을(를) 불러올까요? 지금 이야기는 새 칸에 자동으로 저장한 뒤 바꿔요.`, '불러오기')) return;
            if (storyHasStuff()) saveStory(`자동 저장 · 불러오기 전`);
            const c = charWho(), u = userWho();
            if (a.char) { S.houses[c.hkey] = structuredClone(a.char); S.houses[c.hkey].meta = { owner: c.avatar, ownerName: c.name, created_at: Date.now() }; S.houses[c.hkey].seeded = true; }
            if (a.user) { S.houses[u.hkey] = structuredClone(a.user); S.houses[u.hkey].meta = { owner: u.avatar, ownerName: u.name, created_at: Date.now() }; S.houses[u.hkey].seeded = true; }
            save(); st.page = null; closeSheet(); toast('success', `${pad(a.no || 0)}번을 불러왔어요`); st.force = true; render(); st.force = false; return;
        }
        case 'saveDel': {
            const a = S.archive.find(x => x.id === d.id); if (!a) return;
            if (!await confirmAsk(`${pad(a.no || 0)}번 「${esc(a.name)}」 저장을 지울까요? 되돌릴 수 없어요.`)) return;
            const files = filesOf([a.char, a.user]);
            S.archive = S.archive.filter(x => x !== a); save();
            for (const f of files) dropFile(null, f);
            closeSheet(); st.force = true; render(); st.force = false; return;
        }
        case 'setChip': {
            setValue(d.scope, d.key, d.val);
            if (d.key === 'provider') st.customModel = false;
            if (d.key === 'quickButton') syncQuick();
            st.force = true; render(); st.force = false; return;
        }
        case 'clockShift': { const c = ensureClock(); if (!c) return; c.date = shiftDate(c.date || today(), Number(d.n)); chatClock.key = null; syncToday(); save(); st.force = true; render(); st.force = false; return; }
        case 'fixedReset': Object.assign(S.fixed, FIXED_DEFAULTS); save(); st.force = true; render(); st.force = false; toast('success', '고정 프롬프트를 기본값으로 돌렸어요'); return;
        case 'refreshModels': {
            if (['nai', 'st'].includes(S.provider)) return;
            const prov = ['gemini', 'compat'].includes(S.provider) ? S.provider : 'openai';
            try {
                const ids = await fetchModels(prov);
                if (!ids.length) return toast('warning', '이미지 모델을 찾지 못했어요. 기본 목록을 그대로 써요.');
                S[prov + 'Models'] = ids; save(); st.force = true; render(); st.force = false;
                toast('success', `이미지 모델 ${ids.length}개를 받았어요.`);
            } catch (e) { toast('error', '목록을 받지 못했어요. ' + (e.message || '')); }
            return;
        }
        case 'addItem': formPhoto = null; openSheet(itemFormHtml(d.coll)); return;
        case 'addMeal': formPhoto = null; openSheet(mealFormHtml()); return;
        case 'addDate': openSheet(dateFormHtml()); return;
        case 'outfit': openSheet(outfitFormHtml(h)); return;
        case 'item': openSheet(itemSheetHtml(h, d.id), ['item', d.id]); return;
        case 'shot': if (d.id) openSheet(shotSheetHtml(h, d.id), ['shot', d.id]); return;
        case 'gen': st.genPreset = d.frame ? { frame: d.frame } : null; openSheet(genFormHtml(h, d.kind, d.id)); return;
        case 'genEntry': { const m = h.meals.find(x => x.id === d.id); if (!m) return; st.genPreset = { id: m.id, note: m.text, cast: whoMeal(m), extra: m.photo || m.ref || null }; openSheet(genFormHtml(h, 'free')); return; }
        case 'faceGen': {
            const w = d.who === 'user' ? 'user' : 'char';
            const back = st.who; st.who = w;
            const ok = startGenerate({ kind: 'face' });
            st.who = back;
            if (ok) { closeSheet(); st.tab = 'album'; st.page = null; st.filter = 'all'; st.albumWho = 'all'; render(); toast('info', '시트를 읽고 증명사진처럼 뽑는 중이에요. 다 되면 창이 열려요.'); }
            return;
        }
        case 'editItem': { const f = findItem(h, d.id); if (f) openSheet(itemFormHtml(f.coll, f.it)); return; }
        case 'formPhoto': {
            const b64 = await pickPhoto();
            if (b64) { formPhoto = b64; const s = sheet?.el.querySelector('[data-photo-state]'); if (s) s.textContent = '사진 1장 올림'; }
            return;
        }
        case 'saveItem': {
            const nm = val('name');
            if (!nm) return toast('warning', '이름을 적어 주세요');
            const it = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, name: clip(nm, 80), category: chipVals('category')[0] || '기타', note: clip(val('note'), 500), image: null, removed_at: null, reply: null, reply_at: null };
            if (d.coll === 'room') it.spot = clip(val('spot'), 60);
            try { if (formPhoto) it.image = await uploadB64(formPhoto, 'jpg', it.id); } catch (e) { toast('error', e.message + ' 적은 내용은 그대로 있어요. 다시 눌러 주세요.'); return; }
            formPhoto = null;
            h[d.coll].push(it); save(); closeSheet();
            st.tab = 'home'; st.page = d.coll; render();
            askRemark(d.coll, it.id);
            return;
        }
        case 'saveItemEdit': {
            const f = findItem(h, d.id); if (!f) return;
            const nm = val('name'); if (!nm) return toast('warning', '이름을 적어 주세요');
            Object.assign(f.it, { name: clip(nm, 80), category: chipVals('category')[0] || '기타', note: clip(val('note'), 500) });
            if (f.coll === 'room') f.it.spot = clip(val('spot'), 60);
            save(); if (sheetStack.at(-1)?.name === 'item') sheetStack.pop(); openSheet(itemSheetHtml(h, d.id), ['item', d.id], { name: 'item', data: { id: d.id } }); break;
        }
        case 'itemPhoto': {
            const f = findItem(h, d.id); if (!f) return;
            const b64 = await pickPhoto(); if (!b64) return;
            try { const old = f.it.image; f.it.image = await uploadB64(b64, 'jpg', f.it.id + '-' + Date.now().toString(36)); dropFile(h, old); save(); } catch (e) { toast('error', e.message); }
            refreshSheet(); break;
        }
        case 'toggleRemove': { const f = findItem(h, d.id); if (!f) return; f.it.removed_at = f.it.removed_at ? null : Date.now(); f.it.removed_sd = f.it.removed_at ? today() : null; save(); refreshSheet(); break; }
        case 'delItem': {
            const f = findItem(h, d.id); if (!f) return;
            if (!await confirmAsk(`「${esc(f.it.name)}」을(를) 완전히 지울까요? 잘못 넣었을 때만 쓰세요. 치우기는 기록이 남아요.`)) return;
            f.house[f.coll] = f.house[f.coll].filter(x => x !== f.it);
            for (const o of f.house.outfits) o.item_ids = o.item_ids.filter(i => i !== d.id);
            f.house.outfits = f.house.outfits.filter(o => o.item_ids.length);
            dropFile(h, f.it.image); save(); closeSheet(); break;
        }
        case 'delReply': { const f = findItem(h, d.id); if (f) { f.it.reply = null; f.it.reply_at = null; save(); refreshSheet(); } break; }
        case 'reRemark': askRemark(d.coll, d.id); refreshSheet(); return;
        case 'saveMeal': {
            const text = clip(val('text'), 500);
            if (!text && !formPhoto) return toast('warning', '무슨 밥인지 적거나 사진을 붙여 주세요');
            const m = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, text, photo: null, together: chipVals('together')[0] === '1', reply: null, reply_at: null };
            try { if (formPhoto) m.photo = await uploadB64(formPhoto, 'jpg', m.id); } catch (e) { toast('error', e.message + ' 적은 내용은 그대로 있어요. 다시 눌러 주세요.'); return; }
            formPhoto = null;
            h.meals.push(m); save(); closeSheet();
            st.tab = 'diary'; st.page = null; st.date = today(); render();
            askRemark('meals', m.id);
            return;
        }
        case 'delMeal': {
            const m = h.meals.find(x => x.id === d.id); if (!m) return;
            if (!await confirmAsk('이 기록을 지울까요?')) return;
            h.meals = h.meals.filter(x => x !== m); dropFile(h, m.photo); dropFile(h, m.ref); save(); closeSheet(); break;
        }
        case 'saveOutfit': {
            const ids = chipVals('items');
            let o = todayOutfit(h);
            if (!ids.length) { if (o) h.outfits = h.outfits.filter(x => x !== o); save(); closeSheet(); break; }
            if (!o) { o = { id: newId(), date: today(), created_at: Date.now(), item_ids: [], note: '', reply: null, reply_at: null }; h.outfits.push(o); }
            const changed = o.item_ids.join() !== ids.join();
            o.item_ids = ids; o.note = clip(val('note'), 200);
            save(); closeSheet(); render();
            if (changed) askRemark('outfits', o.id);   // 내 차림에는 한마디가 없다(askRemark가 거른다)
            return;
        }
        case 'saveDate': {
            const date = val('date'), title = clip(val('title'), 60);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) return toast('warning', '날짜와 이름을 적어 주세요');
            h.dates.push({ id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, date, title, yearly: chipVals('yearly')[0] === '1' });
            save(); closeSheet(); st.tab = 'diary'; st.page = null; st.date = date; break;
        }
        case 'delDate': if (await confirmAsk('이 기념일을 지울까요?')) { h.dates = h.dates.filter(x => x.id !== d.id); save(); } break;
        case 'dayLine': if (sheet?.el.querySelector('[name="memo"]')) { const rec = dayRec(h, st.date); rec.note = clip(val('memo'), 1000); save(); closeSheet(); } if (!st.busy.has('day:' + st.date)) askDayLine(st.date); return;
        case 'dry': {
            const ta = sheet?.el.querySelector('[name="prompt"]');
            if (!ta || ta.value.trim() || ta.dataset.busy) return;
            try {
                const job = buildJob(h, genOptions(d.kind, d.id, true));
                ta.dataset.busy = '1'; ta.placeholder = S.writer && job.task ? '모델이 프롬프트를 쓰는 중…' : '';
                const text = await finalPrompt(h, job);
                if (!ta.value.trim()) ta.value = text;
            } catch (e) { ta.placeholder = e.message; }
            delete ta.dataset.busy;
            return;
        }
        case 'retryGen': {
            const f = st.lastFail; if (!f) return closeSheet();
            const back = st.who; st.who = f.who;
            const ok = startGenerate(f.o);
            st.who = back;
            if (ok) { st.lastFail = null; closeSheet(); render(); }
            return;
        }
        case 'runGen': if (startGenerate(genOptions(d.kind, d.id, false))) { closeSheet(); if (d.kind !== 'item') { st.tab = d.kind === 'room' ? 'home' : 'album'; st.page = null; st.filter = 'all'; st.albumWho = 'all'; } render(); } return;
        case 'upload': {
            const b64 = await pickPhoto(); if (!b64) return;
            const e = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, file: null, kind: 'upload', source: 'uploaded', who: st.tab === 'album' && st.albumWho !== 'all' ? st.albumWho : st.who, prompt: '', caption: '', item_ids: [], status: 'done', error: null, reference: false, favorite: false };
            try { e.file = await uploadB64(b64, 'jpg', e.id); } catch (err) { return toast('error', err.message); }
            h.album.push(e); save(); if (st.tab !== 'album') st.albumWho = 'all'; st.tab = 'album'; st.page = null; st.filter = 'all'; render(); curAct = null; sheetStack = []; openSheet(shotSheetHtml(h, e.id), ['shot', e.id], { name: 'shot', data: { id: e.id } }); toast('info', '무슨 사진인지 태그와 설명을 적어 두면 AI가 알아봐요.'); return;
        }
        case 'favTile': { const e = h.album.find(x => x.id === d.id); if (e) { e.favorite = !e.favorite; save(); } break; }
        case 'saveShot': {                               // 아이폰·아이패드만: 공유 창(→ "이미지 저장")을 띄운다. 그 밖에는 링크가 그대로 내려받는다
            if (!isIOS()) return;
            const e = h.album.find(x => x.id === d.id); if (!e) return;
            try {
                const blob = await (await fetch(src(e.file))).blob();
                const file = new File([blob], dlName(e), { type: blob.type || 'image/jpeg' });
                if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
            } catch (err) { if (err?.name === 'AbortError') return; }
            sheet?.el.querySelector('.ah-full')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
            toast('info', '사진을 길게 눌러 "사진 앱에 저장"을 골라 주세요');
            return;
        }
        case 'fav': { const e = h.album.find(x => x.id === d.id); if (e) { e.favorite = !e.favorite; save(); refreshSheet(); } break; }
        case 'ref': { const e = h.album.find(x => x.id === d.id); if (e) { e.reference = !e.reference; save(); refreshSheet(); } break; }
        case 'delShot': {
            const e = h.album.find(x => x.id === d.id); if (!e) return;
            if (e.status === 'done' && !await confirmAsk('이 사진을 앨범에서 지울까요?')) return;
            st.ctl.get(e.id)?.abort('cancel');
            h.album = h.album.filter(x => x !== e);
            for (const coll of Object.keys(COLLS)) for (const it of h[coll]) if (it.image === e.file) it.image = null;
            dropFile(h, e.file); save(); closeSheet(); break;
        }
        case 'avatarRef': {
            const w = d.who === 'user' ? userWho() : d.who === 'char' ? charWho() : ch;
            try {
                if (w.isUser && !personaAvatar) throw new Error('no persona avatar');
                const u = await toDataUrl(w.isUser ? `/User Avatars/${encodeURIComponent(personaAvatar)}` : `/characters/${encodeURIComponent(w.avatar)}`);
                const e = { id: newId(), created_at: Date.now(), sd: today(), stm: storyNow().time, file: null, kind: 'upload', source: 'uploaded', who: w.key, prompt: '', caption: `${w.name} 아바타`, tags: [w.name, '얼굴'], desc: `${w.name}'s avatar, used as the face reference`, item_ids: [], status: 'done', error: null, reference: true, favorite: false };
                e.file = await uploadB64(u.split(',')[1], 'png', e.id);
                h.album.push(e); save(); toast('success', '아바타를 기준 사진으로 넣었어요');
            } catch (e) { toast('error', '아바타를 가져오지 못했어요'); }
            st.force = true; render(); st.force = false; if (sheet?.origin?.name === 'refSheet') sheet.el.innerHTML = sheetWrap(refSheetHtml());
            return;
        }
        default: return;
    }
    render();
}
function keepMeal() { const v = $root.find('#ah_meal').val(); $root.find('#ah_meal').val(''); render(); $root.find('#ah_meal').val(v); }
function maybeSeed() { const h = house(); if (h && S.autoSeed && !h.seeded && !st.seedFailed.has(houseKey())) seedHouse(); }
function toTop() { const m = $root?.find('.ah-main')[0]; if (m) m.scrollTop = 0; }
function genOptions(kind, id, dry) {
    const o = { kind: kind === 'edit' ? 'free' : kind, note: val('note'), prompt: dry ? '' : val('prompt') };
    if (kind === 'outfit') o.item_ids = chipVals('items');
    if (kind === 'item') o.item_ids = [id];
    if (kind === 'edit') { o.base_id = id; if (dry && !o.note) o.note = '…'; }
    if (kind === 'free') { o.size = chipVals('size')[0]; o.cast = chipVals('cast')[0] || 'none'; o.place = chipVals('place')[0] || ''; o.item_ids = chipVals('items'); o.frame = chipVals('frame')[0] || ''; if (sheet?.el.querySelector('[data-group="cast"]')) o.wear = { char: chipVals('wear_char'), user: chipVals('wear_user') }; if (st.genPreset) { o.extra = st.genPreset.extra || undefined; o.entry_id = st.genPreset.id; } }
    return o;
}
const LOCKED = new Set(['mealGo', 'saveItem', 'saveItemEdit', 'saveMeal', 'saveMemo', 'saveDate', 'saveOutfit', 'avatarRef', 'faceGen', 'runGen', 'runRegen', 'retryGen', 'saveNew']);
function wire(el) {
    el.addEventListener('click', e => {
        const t = e.target.closest('[data-act]');
        if (t && el.contains(t) && t.dataset.act === 'saveShot' && isIOS()) e.preventDefault();   // 아이폰은 파일 앱이 아니라 사진 앱으로 보낸다
        if (!t || !el.contains(t)) return;
        const a = t.dataset.act, lock = LOCKED.has(a);
        if (lock) { if (st.acting.has(a)) return; st.acting.add(a); t.classList.add('ah-busy'); }   // 처리 중에 또 눌러도 두 번 되지 않게
        act(a, t, el.classList.contains('ah-sheet')).catch(err => { console.error('[Snap Diary]', err); toast('error', err.message || '문제가 생겼어요'); }).finally(() => { if (lock) { st.acting.delete(a); t.classList.remove('ah-busy'); } });
    });
    el.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const t = e.target;
        if (t.matches('textarea, input')) { if (e.key === 'Enter') e.stopPropagation(); return; }   // 팝업이 Enter로 닫히지 않게
        if (t.matches('[role="button"], summary')) { e.stopPropagation(); if (t.matches('[role="button"]')) { e.preventDefault(); t.click(); } }
    });
    el.addEventListener('change', e => {
        const t = e.target; const h = house();
        if (!h) return;
        if (t.dataset.key) {
            if (t.dataset.scope === 'amemo') { const a = S.archive.find(x => x.id === t.dataset.key); if (a) { a.memo = clip(t.value, 200); persist(); st.force = true; render(); st.force = false; } return; }
            if (t.dataset.scope === 'aname') { const a = S.archive.find(x => x.id === t.dataset.key); if (a) { a.name = clip(t.value, 40) || a.name; persist(); st.force = true; render(); st.force = false; } return; }
            if (t.dataset.scope === 'model') {
                if (t.value === '__custom') { st.customModel = true; } else { st.customModel = false; S[t.dataset.key] = t.value; save(); }
                st.force = true; render(); st.force = false; return;
            }
            setValue(t.dataset.scope, t.dataset.key, t.value); if (t.dataset.scope === 'c') { st.force = true; render(); st.force = false; } return;
        }
        if (t.dataset.field === 'note') { const v = clip(t.value, 1000); const rec = dayRec(h, st.date); rec.note = v; if (!rec.note && !rec.char) h.days = h.days.filter(x => x !== rec); save(); }
        if (t.dataset.shottags) { const e3 = h.album.find(x => x.id === t.dataset.shottags); if (e3) { e3.tags = t.value.split(/[,，、]/).map(x => clip(x, 30)).filter(Boolean).slice(0, 12); save(); } return; }
        if (t.dataset.shotdesc) { const e4 = h.album.find(x => x.id === t.dataset.shotdesc); if (e4) { e4.desc = clip(t.value, 400); save(); } return; }
        if (t.dataset.shot) { const e2 = h.album.find(x => x.id === t.dataset.shot); if (e2) { e2.caption = clip(t.value, 60); save(); render(); } }
    });
}

/* ───────── 열기 ───────── */
function buildRoot() {
    const el = document.createElement('div');
    el.id = 'athome';
    el.className = 'ah-root';
    el.innerHTML = `${btn('close', '×', 'ah-round ah-x', 'title="닫기"')}<div class="ah-main"></div>
        <div class="ah-nav"><div class="ah-tabs">${btn('tab', '집', '', 'data-tab="home"')}${btn('tab', '일기', '', 'data-tab="diary"')}${btn('tab', '앨범', '', 'data-tab="album"')}${btn('tab', '설정', '', 'data-tab="set"')}</div>${btn('gen', icon('fa-wand-magic-sparkles'), 'ah-fab', 'data-kind="free" title="사진 만들기"')}</div>`;
    wire(el);
    $root = $(el);
}
async function open() {
    const c = ctx();
    if (!await storeReady()) return;
    if (st.lost) { toast('warning', `뽑던 사진 ${st.lost}장이 끊겼어요(새로고침하거나 탭이 닫혔어요). 요금은 나갔을 수 있어요.`, { timeOut: 12000 }); st.lost = 0; }
    if (!$root) buildRoot();
    if (mainPopup?.dlg?.open) return;
    await readPersona();
    migratePersona();
    syncShared();
    chatClock.key = null; st.date = today(); lastToday = st.date;
    render();
    maybeSeed();
    mainPopup = new c.Popup($root, c.POPUP_TYPE.TEXT, '', { wide: true, large: true, okButton: false, cancelButton: false, allowVerticalScrolling: false });
    mainPopup.show();
    setTimeout(() => { const f = document.activeElement; if (f && $root[0].contains(f) && f.matches('[role="button"]')) f.blur(); }, 0);   // 열자마자 ×에 초점 테두리가 생기지 않게
    const dlg = mainPopup.dlg, pop = mainPopup;
    if (dlg && !dlg.dataset.ahOut) {
        dlg.dataset.ahOut = '1';
        dlg.addEventListener('click', e => {
            if (e.target !== dlg) return;                // 창 안을 누른 것
            const r = dlg.getBoundingClientRect();
            if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
            const { clientX: x, clientY: y } = e;
            pop.complete(ctx().POPUP_RESULT.AFFIRMATIVE);
            let n = 0;
            const t = setInterval(() => {                // 닫히는 동작이 끝나면 아래에 있던 것을 누른다
                if (dlg.open && ++n < 40) return;
                clearInterval(t);
                const under = document.elementFromPoint(x, y);
                if (under && under !== document.body && under !== document.documentElement) under.click();
            }, 25);
        });
    }
}

/* ───────── 확장 탭 설정 ───────── */
async function fetchModels(prov) {
    if (prov === 'gemini') {
        if (!S.geminiKey) throw new Error('Gemini API 키를 먼저 넣어 주세요.');
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': S.geminiKey } });
        if (!r.ok) throw await apiError(r);
        return ((await r.json()).models || []).filter(m => /image/i.test(m.name) && !/imagen|embedding/i.test(m.name) && (m.supportedGenerationMethods || ['generateContent']).includes('generateContent')).map(m => m.name.replace(/^models\//, '')).sort().reverse();
    }
    if (prov === 'compat') {
        if (!S.compatBase) throw new Error('API 주소를 먼저 넣어 주세요.');
        const r2 = await fetch(`${S.compatBase.replace(/\/+$/, '')}/models`, { headers: S.compatKey ? { Authorization: 'Bearer ' + S.compatKey } : {} });
        if (!r2.ok) throw await apiError(r2);
        const all = ((await r2.json()).data || []).map(m => m.id).filter(Boolean);
        const img = all.filter(id => /image|imagine|flux|diffusion|sd|dall|draw|picture|kolors|seedream|qwen-image|ideogram|recraft/i.test(id));
        return (img.length ? img : all).slice(0, 200);
    }
    if (!S.openaiKey) throw new Error('OpenAI API 키를 먼저 넣어 주세요.');
    const r = await fetch(`${S.openaiBase.replace(/\/+$/, '')}/models`, { headers: { Authorization: 'Bearer ' + S.openaiKey } });
    if (!r.ok) throw await apiError(r);
    return ((await r.json()).data || []).map(m => m.id).filter(id => /image/i.test(id) && !/dall-e/i.test(id)).sort().reverse();
}
function settingsHtml() {
    return `<div class="inline-drawer" id="athome_settings"><div class="inline-drawer-toggle inline-drawer-header"><b>Snap Diary <small>v${VERSION}</small></b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
    <div class="inline-drawer-content"><div class="ah-set">
        <div class="menu_button menu_button_icon" id="ah_open"><i class="fa-solid fa-house-chimney"></i><span>지금 캐릭터의 집 열기</span></div>
        <small>API 키, 모델, 그림체, 프롬프트, 한마디 설정은 집 화면 아래의 "설정" 탭에 있어요.</small>
    </div></div></div>`;
}
function bindSettings() {
    $('#extensions_settings').append(settingsHtml());
    $('#ah_open').on('click', () => { open(); });
}

/* ───────── 채팅 입력창의 바로가기 버튼 ───────── */
function syncQuick() {
    const el = document.getElementById('athome_quick');
    if (!S.quickButton) { el?.remove(); return; }
    if (el) return;
    const b = document.createElement('div');
    b.id = 'athome_quick';
    b.className = 'fa-solid fa-house-chimney interactable';
    b.title = `Snap Diary v${VERSION}`;
    b.tabIndex = 0;
    b.addEventListener('click', () => { open(); });
    document.getElementById('rightSendForm')?.prepend(b);
}

/* ───────── 시작 ───────── */
jQuery(async () => {
    const c = ctx();
    loadSettings();
    store.ready = initStore(); await store.ready;      // 집·저장 칸 자료는 파일에서 읽는다(처음이면 settings.json에서 옮긴다)
    failStaleJobs();
    bindSettings();
    syncQuick();
    readPersona();
    $('#extensionsMenu').append(`<div id="athome_wand" class="extension_container"><div class="list-group-item flex-container flexGap5 interactable" tabindex="0"><div class="fa-solid fa-house-chimney extensionsMenuExtensionButton"></div><span>Snap Diary</span></div></div>`);
    $('#athome_wand').on('click', () => { open(); });
    const E = c.eventTypes;
    c.eventSource.on(E.CHAT_CHANGED, async () => { await readPersona(); if (mainPopup?.dlg?.open) migratePersona(); st.page = null; closeSheet(); chatClock.key = null; st.date = today(); lastToday = st.date; refreshPrompt(); render(); if (mainPopup?.dlg?.open) maybeSeed(); });
    c.eventSource.on(E.GENERATION_STARTED, () => refreshPrompt());
    // 채팅의 날짜가 넘어가면 일기의 "오늘"도 따라간다(글만 읽는다. 모델을 부르지 않음)
    const onChat = () => { chatClock.key = null; if (syncToday() && mainPopup?.dlg?.open) render(); };
    for (const k of ['MESSAGE_RECEIVED', 'MESSAGE_SENT', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'MESSAGE_UPDATED', 'MESSAGE_DELETED']) if (E[k]) c.eventSource.on(E[k], onChat);
    if (E.CHARACTER_RENAMED) c.eventSource.on(E.CHARACTER_RENAMED, (oldAvatar, newAvatar) => {
        for (const k of Object.keys(S.houses)) {
            const nk = k === oldAvatar ? newAvatar : k.startsWith(oldAvatar + '::') ? newAvatar + k.slice(oldAvatar.length) : k.endsWith('::' + oldAvatar) ? k.slice(0, -oldAvatar.length) + newAvatar : k;
            if (nk !== k && !S.houses[nk]) { S.houses[nk] = S.houses[k]; delete S.houses[k]; }
        }
        for (const h of Object.values(S.houses)) if (h.meta?.owner === oldAvatar) h.meta.owner = newAvatar;
        for (const a of S.archive) if (a.owner === oldAvatar) a.owner = newAvatar;
        persist();
    });
    for (const ev of ['pagehide', 'visibilitychange']) window.addEventListener(ev, () => { if (ev === 'pagehide' || document.visibilityState === 'hidden') flushStore(); });   // 화면을 떠날 때 밀린 저장을 바로 보낸다
    window.addEventListener('beforeunload', e => { if (st.jobs.size) { e.preventDefault(); e.returnValue = ''; } });   // 뽑는 중에 닫으려 하면 한 번 묻는다
    refreshPrompt();
    globalThis.AtHome = { version: VERSION, storyNow, parseStoryTime, composePrompt, finalPrompt, state: st, settings: () => S, store, flushStore, house, open: () => { open(); }, buildJob, stateText, refreshPrompt };
    console.log(`[Snap Diary] v${VERSION} 준비됨`);
});
