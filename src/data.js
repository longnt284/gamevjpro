// Species, skills and the rules of growth. kg is the adult weight used by "the big swallow the small".
export const TIERS = ['', 'Con non', 'Thợ săn nhỏ', 'Dã thú', 'Bá chủ'];
export const NEED = [0, 22, 120, 620, 2400]; // food needed to finish each tier
export const APEX = 7000;
export const SWALLOW = 6; // swallow whole anything six times lighter
const s = (name, diet, tier, len, kg, run, hp, dmg, armor, skill, next, about) => ({ name, diet, tier, len, kg, run, hp, dmg, armor, skill, next, about });
export const SPECIES = {
  compy: s('Compsognathus', 'meat', 1, 1.3, 4, 8.2, 1, 1, 0, 'dash', ['raptor', 'dilo'], 'Nhỏ, nhanh, sống nhờ thằn lằn và thú con.'),
  psitta: s('Psittacosaurus', 'plant', 1, 1.7, 9, 7.6, 1.2, .8, .05, 'dash', ['pachy', 'galli'], 'Mỏ vẹt, đuôi lông cứng, ăn dương xỉ non.'),
  raptor: s('Velociraptor', 'meat', 2, 2.7, 42, 12.6, .9, 1.15, 0, 'pounce', ['carno', 'allo'], 'Vồ mồi từ xa, vuốt cong gây chảy máu.'),
  dilo: s('Dilophosaurus', 'meat', 2, 5.2, 85, 10.8, 1, 1, 0, 'spit', ['allo', 'spino3'], 'Hai mào đỏ, phun nọc làm con mồi chậm lại.'),
  pachy: s('Pachycephalosaurus', 'plant', 2, 4.4, 95, 10.4, 1.15, .9, .1, 'charge', ['anky', 'stego'], 'Sọ dày, húc choáng đối thủ.'),
  galli: s('Gallimimus', 'plant', 2, 4.2, 70, 14.2, .95, .7, 0, 'dash', ['para', 'stego'], 'Chạy nhanh nhất đảo, gần như không ai đuổi kịp.'),
  carno: s('Carnotaurus', 'meat', 3, 8, 1500, 13.6, .95, 1.1, .05, 'charge', ['rex', 'spino'], 'Đôi sừng và cú lao thẳng tốc độ cao.'),
  allo: s('Allosaurus', 'meat', 3, 9.6, 1900, 11.8, 1.05, 1.1, .05, 'frenzy', ['rex', 'spino'], 'Ba nhát cắn liên tiếp.'),
  para: s('Parasaurolophus', 'plant', 3, 9.4, 2100, 12, 1.15, .75, .05, 'call', ['trike', 'brachio'], 'Tiếng kèn từ mào hồi máu cho cả đàn.'),
  stego: s('Stegosaurus', 'plant', 3, 7.8, 2600, 8, 1.2, 1.1, .15, 'sweep', ['trike', 'brachio'], 'Đuôi gai quét ngã kẻ bám sau lưng.'),
  anky: s('Ankylosaurus', 'plant', 3, 6.6, 3000, 7.4, 1.25, 1.15, .4, 'smash', ['trike', 'brachio'], 'Giáp xương toàn thân, chùy đuôi gây choáng.'),
  rex: s('Tyrannosaurus Rex', 'meat', 4, 12.8, 8000, 11.2, 1.1, 1.3, .08, 'terror', [], 'Vua bạo chúa. Tiếng gầm khiến kẻ yếu tháo chạy.'),
  spino: s('Spinosaurus', 'meat', 4, 14.2, 7600, 10.4, 1.1, 1.15, .05, 'sweep', [], 'Bơi nhanh như cá sấu, làm chủ sông hồ.'),
  trike: s('Triceratops', 'plant', 4, 8.6, 8200, 10, 1.25, 1.2, .2, 'charge', [], 'Ba sừng, lao tới húc văng cả bạo chúa.'),
  brachio: s('Brachiosaurus', 'plant', 4, 21, 15000, 7.4, 1.3, .9, .1, 'stomp', [], 'Khổng lồ. Giậm chân rung chuyển mặt đất.'),
  lizard: s('Thằn lằn', 'plant', 0, .62, .13, 5, .6, .3, 0, null, [], ''), mammal: s('Thú nhỏ', 'plant', 0, .5, .11, 5.6, .6, .2, 0, null, [], ''),
};
SPECIES.dilo.next = ['allo', 'carno'];
export const IDS = Object.keys(SPECIES);
export const SKILLS = {
  dash: { name: 'Bứt tốc', cd: 6, st: 18, icon: '»', about: 'Vọt lên nhanh gấp đôi trong 1 giây' }, pounce: { name: 'Vồ mồi', cd: 5, st: 22, icon: '⤴', about: 'Nhảy vồ, trúng thì gây chảy máu' },
  spit: { name: 'Phun nọc', cd: 5, st: 14, icon: '☄', about: 'Nọc bay xa, làm chậm 3 giây' }, charge: { name: 'Lao húc', cd: 7, st: 26, icon: '➤', about: 'Lao thẳng, húc văng và làm choáng' },
  frenzy: { name: 'Cuồng cắn', cd: 7, st: 24, icon: '⋙', about: 'Ba nhát cắn liên tiếp' }, call: { name: 'Kèn gọi đàn', cd: 14, st: 15, icon: '♪', about: 'Hồi 20% máu cho mình và bạn gần đó' },
  sweep: { name: 'Quét đuôi', cd: 5, st: 20, icon: '↻', about: 'Đánh mọi kẻ xung quanh, đẩy lùi' }, smash: { name: 'Chùy đuôi', cd: 6, st: 24, icon: '⚒', about: 'Đòn cực nặng quanh đuôi, gây choáng' },
  terror: { name: 'Gầm khiếp vía', cd: 16, st: 20, icon: '◉', about: 'Kẻ nhỏ bỏ chạy, bạn cắn mạnh hơn 35% trong 6 giây' }, stomp: { name: 'Giậm đất', cd: 7, st: 24, icon: '▼', about: 'Chấn động phía trước, gây choáng' },
};
export const scaleOf = (g, apex = 0) => .62 + .38 * Math.min(1, g) + .25 * Math.min(1, apex);
export const kgOf = (sp, k) => SPECIES[sp].kg * k * k * k;
export const hpOf = (sp, kg) => 24 * Math.pow(kg, .43) * SPECIES[sp].hp;
export const dmgOf = (sp, kg) => 6.5 * Math.pow(kg, .4) * SPECIES[sp].dmg;
export const meatOf = (kg) => 1.1 + 2.4 * Math.pow(kg, .56);
export const kgText = (kg) => (kg < 10 ? kg.toFixed(1) + ' kg' : kg < 1000 ? Math.round(kg) + ' kg' : (kg / 1000).toFixed(1) + ' tấn');
export const starter = { meat: 'compy', plant: 'psitta' };
