// Every species has three skills of its own, written as a short timeline of building blocks.
// Lengths are [a, b] = a x body length + b metres. d = damage in bites. The host runs them (cast.js), the screen draws them (fx/skillfx.js).
const K = (name, about, cd, st, act, ...ops) => ({ name, about, cd, st, act, ops, aim: !ops.some((o) => o.noaim) });
const area = (t, f, r, d, vis, o) => ({ op: 'area', t, f, r, d, vis, ...o }), cone = (t, r, arc, d, vis, o) => ({ op: 'cone', t, r, arc, d, vis, ...o }), rush = (t, dur, sp, d, o) => ({ op: 'rush', t, dur, sp, d, ...o });
const proj = (t, n, spread, sp, dur, d, vis, o) => ({ op: 'proj', t, n, spread, sp, dur, d, vis, size: [.05, .25], ...o }), line = (t, len, w, d, vis, o) => ({ op: 'line', t, len, w, d, vis, n: 7, dur: .5, ...o }), zone = (t, f, r, dur, d, vis, o) => ({ op: 'zone', t, f, r, dur, d, vis, every: .5, ...o });
const rain = (t, n, r, d, vis, o) => ({ op: 'rain', t, n, r, d, vis, hit: [.12, 1.6], every: .22, delay: .9, ...o }), chain = (t, n, r, d, o) => ({ op: 'chain', t, n, r, d, ...o }), buff = (t, dur, o) => ({ op: 'buff', t, dur, ...o }), summon = (t, sp, n, dur, o) => ({ op: 'summon', t, sp, n, dur, ...o });
const orbit = (t, n, dur, r, d, vis, o) => ({ op: 'orbit', t, n, dur, r, d, vis, ...o }), blink = (t, r, o) => ({ op: 'blink', t, r, ...o }), heal = (t, r, p) => ({ op: 'heal', t, r, p }), fear = (t, r, dur) => ({ op: 'fear', t, r, dur });
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const SKILLS = {
  // ---- tier 1 ---------------------------------------------------------------
  compy: [
    K('Bứt tốc', 'Vọt nhanh, để lại vệt nguyên tố sau lưng', 5, 14, 'leap', buff(0, 1.1, { spd: 1.75 }), ...rep(4, (i) => zone(.12 + i * .22, -.2, [0, .8], 2.2, .22, 'pool', { noaim: 1 }))),
    K('Gọi bầy', 'Ba bóng Compy lao vào cắn con mồi trong 9 giây', 12, 18, 'roar', summon(.15, 'compy', 3, 9, { noaim: 1 })),
    K('Vòng xoáy răng', 'Xoay tít quanh mình, cắn năm lần liên tục', 14, 22, 'swipe', buff(0, 1.6, { spd: 1.25 }), ...rep(5, (i) => area(.1 + i * .3, 0, [.6, 1.1], .75, 'spin', { kb: 1 })))],
  micro: [
    K('Lượn bốn cánh', 'Bật cao rồi lượn xa, gió dưới cánh quật ngã kẻ đứng gần', 5, 14, 'leap', area(0, 0, [.5, 1.2], .6, 'gust', { kb: 6 }), rush(0, .8, 1.9, 0, { vy: 8, glide: 1, ghost: 1 })),
    K('Phi vũ', 'Năm lông vũ sắc bay xòe, tự tìm mục tiêu', 7, 16, 'swipe', proj(.12, 5, .7, 20, 1, .55, 'feather', { home: 2.5 })),
    K('Bổ nhào', 'Vọt lên trời rồi giáng xuống đầu con mồi', 13, 22, 'leap', rush(0, .62, 1.6, 0, { vy: 9.5, ghost: 1 }), area(.72, .3, [.9, 1.6], 2.6, 'slam', { kb: 6, up: 5, stun: .5 }))],
  psitta: [
    K('Bứt tốc', 'Vọt đi rồi hất bụi vào kẻ đuổi theo', 5, 14, 'leap', buff(0, 1, { spd: 1.75 }), cone(.05, [.8, 2.5], 1.6, .5, 'gust', { back: 1, kb: 4, noaim: 1 })),
    K('Bão lông gai', 'Mười lông gai bắn tỏa ra mọi phía', 8, 18, 'tail', proj(.2, 10, 6.283, 17, .6, .7, 'spike', { size: [.04, .2], noaim: 1 })),
    K('Lăn tròn', 'Cuộn mình lăn thẳng, húc văng mọi thứ, đỡ 60% sát thương', 13, 22, 'leap', buff(0, 1.7, { arm: .6 }), rush(0, 1.6, 1.8, 1.5, { pierce: 1, kb: 9, stun: .5, roll: 1 }))],
  proto: [
    K('Húc mỏ', 'Lao ngắn, húc choáng', 5, 14, 'headbutt', rush(0, .5, 1.9, 1.4, { stun: .7, kb: 7 })),
    K('Độn thổ', 'Chui xuống đất, không ai đánh trúng, rồi trồi lên hất tung', 10, 18, 'headbutt', buff(0, 1.4, { burrow: 1, spd: 1.35 }), area(1.45, .1, [.9, 1.8], 2.2, 'spikes', { up: 6, stun: .5, kb: 3, noaim: 1 })),
    K('Vòng đá', 'Năm tảng đá xoay quanh người trong 7 giây', 14, 22, 'roar', orbit(.1, 5, 7, [.9, 1.4], .55, 'rock', { noaim: 1 }))],
  // ---- tier 2 ---------------------------------------------------------------
  raptor: [
    K('Vồ mồi', 'Nhảy vồ, găm vuốt làm chảy máu', 5, 14, 'leap', rush(0, .7, 1.9, 1.5, { vy: 5.2, bleed: 5 })),
    K('Liên trảo', 'Năm nhát cào chéo, vừa cào vừa tiến', 7, 18, 'swipe', ...rep(5, (i) => cone(.08 + i * .13, [.75, 1.2], 1.5, .55, i % 2 ? 'slashL' : 'slashR')), rush(0, .6, .7, 0)),
    K('Ảnh sát', 'Biến mất, hiện ra sau lưng con mồi và chém chí mạng', 12, 22, 'swipe', blink(.12, [0, 15]), cone(.22, [.9, 1.4], 2, 2.6, 'cross', { back: 0, stun: .4 }))],
  dilo: [
    K('Phun nọc', 'Tia nguyên tố bay xa, nổ khi chạm', 4, 12, 'spit', proj(.12, 1, 0, 27, 1.2, 1.2, 'glob', { home: 1.2, size: [.05, .35], boom: [.2, 1.4] })),
    K('Mưa nọc', 'Sáu giọt lớn rơi quanh mục tiêu, để lại vũng', 9, 18, 'spit', rain(.15, 6, [0, 5.5], .8, 'glob', { hit: [0, 2.2], pool: 3 })),
    K('Xòe diềm', 'Mào sáng rực, kẻ phía trước hoảng loạn và yếu đi', 14, 22, 'roar', cone(.15, [1.2, 6], 1.9, 1.4, 'flash', { kb: 5 }), fear(.2, [1.2, 7], 3.2), buff(.1, 5, { dmg: .3 }))],
  ovi: [
    K('Ném trứng', 'Trứng nảy hai lần rồi nổ tung', 5, 14, 'spit', proj(.12, 1, 0, 15, 1.5, 1.5, 'egg', { grav: 14, vy: 5, bounce: 2, size: [.05, .3], boom: [.2, 3] })),
    K('Quạt lông', 'Quạt mạnh hai lượt, thổi bay kẻ phía trước', 7, 16, 'swipe', cone(.12, [1.4, 3.5], 1.5, .9, 'gust', { kb: 10 }), cone(.45, [1.6, 4.5], 1.7, 1, 'gust', { kb: 13, up: 3 })),
    K('Ấp tổ', 'Dựng tổ sáng: hồi máu bên trong, đốt kẻ thù đứng gần', 16, 24, 'roar', zone(.1, 0, [.6, 3.4], 6, .35, 'nest', { heal: .045, noaim: 1 }))],
  pachy: [
    K('Lao húc', 'Lao thẳng, húc văng và làm choáng', 6, 16, 'headbutt', rush(0, .95, 1.8, 1.9, { stun: .9, kb: 11 })),
    K('Thiết đầu', 'Ba cú húc dồn dập, cú cuối hất tung', 8, 20, 'headbutt', rush(0, .22, 2.4, .9, { kb: 1.5 }), rush(.36, .22, 2.4, .9, { kb: 1.5 }), rush(.72, .3, 2.7, 1.5, { kb: 9, up: 6, stun: .5 })),
    K('Chấn sọ', 'Nhảy lên bổ đầu xuống, đất nứt bốn hướng', 14, 24, 'slam', rush(0, .42, .9, 0, { vy: 7 }), area(.55, .3, [.4, 1.6], 2, 'slam', { stun: .8, up: 5 }), ...rep(4, (i) => line(.6, [1.2, 5], [0, 1.5], 1, 'crack', { rot: i * 1.571 + .785 })))],
  galli: [
    K('Bứt tốc', 'Không ai đuổi kịp trong 2 giây', 5, 12, 'leap', buff(0, 2, { spd: 1.6 }), area(0, 0, [.3, 1], .4, 'gust', { kb: 5, noaim: 1 })),
    K('Vệt sao băng', 'Chạy như bay, đường chạy bốc lên nguyên tố trong 3 giây', 9, 18, 'leap', buff(0, 1.8, { spd: 1.65 }), ...rep(9, (i) => zone(.08 + i * .2, -.15, [0, 1.5], 3, .4, 'trail', { noaim: 1 }))),
    K('Lốc cát', 'Ném một cơn lốc cuốn mọi thứ trên đường', 14, 22, 'swipe', zone(.2, .6, [.2, 2.8], 5, .5, 'tornado', { move: 8, pull: 5, up: 3, home: 1 }))],
  kentro: [
    K('Quét đuôi gai', 'Quật một vòng, găm gai chảy máu', 5, 14, 'tail', area(.2, 0, [.62, .8], 1.6, 'spin', { kb: 9, bleed: 4, noaim: 1 })),
    K('Phóng gai', 'Tám gai bay lên trời rồi đuổi theo kẻ thù', 8, 18, 'tail', ...rep(4, (i) => proj(.1 + i * .1, 2, 1.6, 15, 1.7, .55, 'spike', { vy: 9, home: 7, grav: 6, from: 'back' }))),
    K('Vòng gai', 'Hai vòng gai mọc lên từ đất, vòng sau rộng hơn', 14, 24, 'slam', area(.25, 0, [.7, 1.2], 1.6, 'spikes', { up: 5, noaim: 1 }), area(.7, 0, [1.3, 3], 1.7, 'spikes', { in: .5, up: 6, stun: .5 }))],
  // ---- tier 3 ---------------------------------------------------------------
  carno: [
    K('Lao húc', 'Cú lao nhanh nhất đảo, húc văng', 6, 16, 'headbutt', rush(0, 1.15, 1.85, 2, { stun: 1, kb: 12 })),
    K('Sừng bốc phá', 'Hất sừng từ dưới lên, cột nguyên tố phun trào', 8, 18, 'headbutt', rush(0, .25, 1.2, 0), cone(.24, [.6, 1.5], 1.4, 1.6, 'upper', { up: 9, kb: 3 }), area(.45, .75, [.2, 2.4], 1.2, 'pillar', { up: 4 })),
    K('Huyết chiến', '7 giây điên cuồng: nhanh hơn, cắn nhanh hơn, mỗi nhát hút máu', 18, 24, 'roar', area(.2, 0, [.7, 2], 1, 'nova', { kb: 5, noaim: 1 }), buff(.1, 7, { spd: 1.3, dmg: .25, haste: .45, leech: .25, rage: 1 }))],
  allo: [
    K('Cuồng cắn', 'Ba nhát cắn liên tiếp', 6, 16, 'bite', ...rep(3, (i) => cone(.12 + i * .24, [.55, 1], 1.5, .95, 'jaws')), rush(0, .7, .8, 0)),
    K('Rìu hàm', 'Bổ hàm xuống, lưỡi chém bay thẳng xuyên mọi thứ', 7, 18, 'headbutt', cone(.24, [.55, 1], 1.3, 1.2, 'slashR'), proj(.26, 1, 0, 24, .95, 1.5, 'crescent', { pierce: 1, size: [.2, .8] })),
    K('Vồ dây chuyền', 'Nhảy từ con mồi này sang con khác, bốn lần', 16, 24, 'leap', ...rep(4, (i) => ({ op: 'blink', t: .1 + i * .32, r: [0, 18], next: i, d: 1.25, vis: 'cross' })))],
  cryo: [
    K('Hơi thở nguyên tố', 'Thở một luồng dài phía trước', 6, 16, 'breath', cone(.2, [1, 4.5], .85, .42, 'breath', { n: 6, every: .18, follow: 1 })),
    K('Mào cộng hưởng', 'Ba vòng sóng lan ra từ mào', 8, 18, 'roar', ...rep(3, (i) => area(.2 + i * .38, .3, [.5 + i * .45, 1 + i], .85, 'ring', { in: i ? .55 : 0, kb: 4, noaim: 1 }))),
    K('Cột nguyên tố', 'Năm cột trồi lên ngay dưới chân kẻ thù', 14, 24, 'slam', rain(.2, 5, [0, 12], 1.35, 'pillar', { hit: [.1, 1.8], delay: .55, up: 7, stun: .4, seek: 1 }))],
  bary: [
    K('Móc câu', 'Phóng móc kéo con mồi về tận hàm', 6, 16, 'swipe', proj(.14, 1, 0, 34, .62, 1, 'hook', { hook: 1, size: [.06, .5] })),
    K('Sóng cuộn', 'Con sóng rộng đẩy tất cả lùi lại', 9, 20, 'swipe', proj(.22, 1, 0, 14, 1.5, 1.7, 'wave', { pierce: 1, size: [.3, 1.6], kb: 12 })),
    K('Xoáy tử thần', 'Lao tới ngoạm chặt rồi xoay tròn xé mồi', 15, 26, 'bite', rush(0, .5, 2, 1, { grab: 1.5, d2: .7 }))],
  utah: [
    K('Vồ xa', 'Cú vồ xa gấp đôi, tiếp đất tóe nguyên tố', 5, 14, 'leap', rush(0, .85, 2.05, 1.6, { vy: 6.4, bleed: 4 }), area(.88, .3, [.3, 1.3], .8, 'burst')),
    K('Lưỡi liềm đôi', 'Hai lưỡi liềm bay đi rồi quay về', 8, 18, 'swipe', proj(.15, 2, .5, 22, 1.5, .95, 'blade', { ret: 1, pierce: 1, size: [.1, .6] })),
    K('Đội săn bóng', 'Hai bóng Raptor cùng săn với bạn 10 giây', 18, 24, 'roar', summon(.15, 'raptor', 2, 10, { mul: 1.7, noaim: 1 }), buff(.1, 6, { spd: 1.15, dmg: .15 }))],
  para: [
    K('Kèn gọi đàn', 'Hồi máu cho mình và bạn quanh đó', 13, 14, 'roar', heal(.15, [0, 45], .2), area(.15, 0, [.8, 4], .5, 'ring', { kb: 6, noaim: 1 })),
    K('Pháo sóng âm', 'Tia âm thanh xuyên thẳng một đường dài', 8, 20, 'breath', line(.25, [1.6, 14], [.12, 1], 1.1, 'beam', { n: 1, dur: .1, kb: 5 }), line(.55, [1.6, 14], [.12, 1], 1.1, 'beam', { n: 1, dur: .1, kb: 5 })),
    K('Giao hưởng', 'Vòm âm nhạc 7 giây: bạn hồi máu, kẻ thù ì ạch', 18, 26, 'roar', zone(.1, 0, [.9, 3], 7, .3, 'dome', { heal: .035, slow: .45, follow: 1, noaim: 1 }))],
  stego: [
    K('Quét đuôi', 'Đánh mọi kẻ xung quanh, đẩy lùi', 5, 14, 'tail', area(.22, -.1, [.6, 1], 1.7, 'spin', { kb: 10, noaim: 1 })),
    K('Tấm lưng xoay', 'Bảy tấm lưng xoay quanh người rồi bắn ra', 10, 20, 'tail', orbit(.1, 7, 3.2, [.55, 1.2], .5, 'plate', { shoot: 1.1, noaim: 1 })),
    K('Hỏa giáp dội', '5 giây dội ngược 60% đòn, hết giờ thì nổ tung', 17, 24, 'roar', buff(.05, 5, { refl: .6, arm: .35 }), area(5, 0, [1, 2.5], 2.4, 'nova', { kb: 10, up: 4, noaim: 1 }))],
  anky: [
    K('Chùy đuôi', 'Đòn cực nặng quanh đuôi, gây choáng', 6, 16, 'tail', area(.24, -.3, [.6, 1], 2.3, 'slam', { stun: 1, kb: 10, noaim: 1 })),
    K('Pháo đài', '6 giây như thành lũy: đỡ 70% sát thương, gai đất mọc quanh chân', 12, 20, 'slam', buff(0, 6, { arm: .7, spd: .85 }), area(.15, 0, [.8, 1.4], 1, 'spikes', { up: 3, noaim: 1 })),
    K('Địa chấn', 'Đất nứt chạy thẳng tới, càng xa càng rộng', 15, 26, 'tail', line(.28, [2.6, 9], [.25, 1.2], 1.9, 'quake', { n: 9, dur: 1, wide: 1.8, stun: .8, up: 5 }))],
  styra: [
    K('Lao húc', 'Lao thẳng với chiếc sừng mũi dài', 6, 16, 'headbutt', rush(0, 1.1, 1.75, 2, { stun: 1, kb: 11 })),
    K('Vương miện gai', 'Chín gai từ diềm cổ bắn xòe rẻ quạt', 7, 18, 'headbutt', proj(.18, 9, 1.4, 25, .7, .6, 'spike', { size: [.05, .3] })),
    K('Xung phong trận', 'Bốn bóng Styraco lao cùng, cày nát một dải đất', 17, 26, 'headbutt', rush(.15, 1.4, 1.7, 1.6, { pierce: 1, kb: 9, stun: .6 }), ...[-1.1, -.55, .55, 1.1].map((x) => proj(.15, 1, 0, 17, 1.6, 1.2, 'herd', { side: x, pierce: 1, size: [.16, .6], kb: 9 })))],
  iguan: [
    K('Gai ngón cái', 'Một nhát đâm chí mạng, chảy máu nặng', 5, 14, 'swipe', rush(0, .2, 1.4, 0), cone(.2, [.5, 1.1], .9, 2.5, 'stab', { bleed: 6 })),
    K('Võ sĩ', 'Bốn đòn liên hoàn, đòn cuối giậm hất tung', 8, 20, 'swipe', rush(0, .8, .7, 0), cone(.12, [.5, 1.1], 1.5, .7, 'slashL'), cone(.32, [.5, 1.1], 1.5, .7, 'slashR'), cone(.52, [.55, 1.1], 1.6, .8, 'slashL'), area(.95, .35, [.4, 1.8], 1.5, 'slam', { up: 7, stun: .5 })),
    K('Rừng gai', 'Khu rừng gai mọc quanh mục tiêu, trói chân 5 giây', 15, 24, 'slam', zone(.25, 0, [.5, 4], 5, .45, 'thorns', { seek: [0, 16], root: .7, slow: .5 }))],
  amarga: [
    K('Roi cổ', 'Vung cổ gai quật ngang phía trước', 5, 14, 'swipe', cone(.22, [.62, 1.4], 2.2, 1.8, 'slashR', { kb: 8 })),
    K('Đàn gai sét', 'Gai cổ rung lên, tia nguyên tố nhảy qua sáu mục tiêu', 8, 18, 'roar', chain(.2, 6, [0, 17], 1.35)),
    K('Cổng trời', 'Vòm 8 giây, trong vòm liên tục có tia giáng xuống kẻ thù', 18, 26, 'slam', zone(.2, 0, [.8, 5], 8, .7, 'gate', { strike: 1, every: .45, noaim: 1 }))],
  // ---- tier 4 ---------------------------------------------------------------
  rex: [
    K('Gầm khiếp vía', 'Kẻ nhỏ bỏ chạy, bạn cắn mạnh hơn 35% trong 7 giây', 14, 18, 'roar', area(.25, .3, [1, 3], .7, 'ring', { kb: 8, noaim: 1 }), fear(.2, [1.4, 26], 5), buff(.1, 7, { dmg: .35, rage: 1 })),
    K('Hơi thở bạo chúa', 'Luồng nguyên tố khổng lồ quét phía trước hai giây', 9, 24, 'breath', cone(.3, [1.25, 6], .7, .42, 'breath', { n: 10, every: .19, follow: 1, big: 1 })),
    K('Mưa thiên thạch', 'Mười thiên thạch giáng xuống quanh kẻ thù', 18, 30, 'roar', rain(.35, 10, [.5, 13], 1.5, 'meteor', { hit: [.12, 2.6], delay: 1, every: .24, up: 5, stun: .4, seek: 1 }))],
  spino: [
    K('Quét đuôi', 'Đuôi khổng lồ quét sạch xung quanh', 5, 16, 'tail', area(.24, -.1, [.6, 1], 1.8, 'spin', { kb: 11, noaim: 1 })),
    K('Buồm xẻ sóng', 'Ba lưỡi sóng khổng lồ chém về phía trước', 8, 22, 'swipe', ...rep(3, (i) => proj(.16 + i * .26, 1, 0, 25, 1.1, .95, 'crescent', { side: (i - 1) * .14, pierce: 1, size: [.17, 1], kb: 3 }))),
    K('Xoáy nước', 'Vòng xoáy hút mọi thứ vào giữa rồi nổ', 18, 28, 'slam', zone(.25, 0, [.6, 5], 4, .4, 'vortex', { seek: [.4, 14], pull: 9, slow: .4, end: 2.4 }))],
  giga: [
    K('Cắn xé', 'Năm nhát cắn vừa lao vừa xé', 6, 18, 'bite', rush(0, .9, .95, 0), ...rep(5, (i) => cone(.1 + i * .18, [.52, 1], 1.4, .62, 'jaws'))),
    K('Đạp đổ trời', 'Nhảy bổ xuống, tạo hố nổ rộng', 10, 24, 'slam', rush(0, .6, 1.3, 0, { vy: 7.5 }), area(.72, .15, [.75, 2], 2.6, 'crater', { up: 7, stun: .9, kb: 6 })),
    K('Khát máu', 'Hóa khổng lồ 9 giây: to thêm 30%, mạnh hơn, hút máu', 20, 28, 'roar', area(.2, 0, [.9, 2], 1.1, 'nova', { kb: 9, noaim: 1 }), buff(.1, 9, { big: .3, dmg: .15, leech: .18, spd: 1.1, rage: 1 }))],
  trike: [
    K('Lao húc', 'Ba sừng lao tới húc văng cả bạo chúa', 6, 18, 'headbutt', rush(0, 1.2, 1.75, 2.1, { stun: 1.1, kb: 13 })),
    K('Ba ngọn lôi thương', 'Ba sừng phóng ba ngọn thương xuyên thẳng', 8, 22, 'headbutt', proj(.22, 3, .22, 34, .95, 1.05, 'lance', { pierce: 1, size: [.09, .8], kb: 4 })),
    K('Khiên diềm', 'Diềm dựng khiên chặn 85% đòn phía trước 3 giây rồi bùng nổ', 16, 26, 'roar', buff(0, 3, { block: .85, spd: .7 }), cone(3.05, [1.6, 6], 1.6, 2.6, 'blast', { kb: 14, stun: .7 }))],
  brachio: [
    K('Giậm đất', 'Chấn động phía trước, gây choáng', 6, 18, 'slam', area(.36, .22, [.35, 1], 1.8, 'slam', { stun: 1.1, kb: 7, up: 3 })),
    K('Roi đuôi trời', 'Đuôi dài quật hai vòng, cực rộng', 9, 22, 'tail', area(.25, 0, [.55, 1], 1.2, 'spin', { kb: 9, noaim: 1 }), area(.7, 0, [.7, 1], 1.4, 'spin', { kb: 12, up: 4 })),
    K('Cột trụ trời', 'Ba vòng cột nguyên tố dựng lên, lan rộng dần', 18, 30, 'slam', ...rep(3, (i) => area(.35 + i * .45, 0, [.3 + i * .24, 1.5 + i], 1.5, 'pillars', { in: i ? .6 : 0, up: 6, stun: .5, noaim: 1 })))],
  theri: [
    K('Vuốt tử thần', 'Chém chữ X, vết chém bay ra xa', 5, 16, 'swipe', cone(.2, [.62, 1.2], 1.6, 1.3, 'cross'), proj(.24, 2, .16, 21, .8, .8, 'crescent', { pierce: 1, size: [.13, .6] })),
    K('Lốc vuốt', 'Xoay tròn hai giây, vuốt chém mọi thứ, vẫn đi được', 10, 24, 'swipe', buff(0, 2, { spd: 1.2, arm: .2 }), ...rep(7, (i) => area(.1 + i * .27, 0, [.62, 1.2], .6, 'spin', { kb: 2, noaim: 1 }))),
    K('Vườn địa ngục', 'Tám vuốt khổng lồ đâm từ đất lên, đuổi theo kẻ thù', 17, 28, 'slam', rain(.25, 8, [.4, 12], 1.35, 'claw', { hit: [.12, 1.8], delay: .5, every: .28, up: 6, seek: 1, stun: .3 }), zone(.3, 0, [.6, 4], 4, .3, 'thorns', { slow: .4 }))],
};
export const KEYS = ['E', 'Q', 'F'];
