// Species, skills and the rules of growth. kg is the adult weight used by "the big swallow the small".
import { EL } from './elements.js';
export const TIERS = ['', 'Con non', 'Thợ săn nhỏ', 'Dã thú', 'Bá chủ'];
export const NEED = [0, 22, 120, 620, 2400]; // food needed to finish each tier
export const APEX = 7000;
export const SWALLOW = 6; // swallow whole anything six times lighter
const s = (name, diet, tier, len, kg, run, hp, dmg, armor, el, next, about) => ({ name, diet, tier, len, kg, run, hp, dmg, armor, el: el ? EL[el] : -1, next, about });
const TOP_M = ['rex', 'spino', 'giga'], TOP_P = ['trike', 'brachio', 'theri'];
export const SPECIES = {
  compy: s('Compsognathus', 'meat', 1, 1.3, 4, 8.2, 1, 1, 0, 'poison', ['raptor', 'dilo', 'ovi'], 'Nhỏ, nhanh, gọi cả bầy cắn hội đồng.'),
  micro: s('Microraptor', 'meat', 1, 1.2, 3.6, 8.6, .92, 1.05, 0, 'wind', ['raptor', 'dilo', 'ovi'], 'Bốn cánh, lượn và bổ nhào từ trên cao.'),
  psitta: s('Psittacosaurus', 'plant', 1, 1.7, 9, 7.6, 1.2, .85, .05, 'wood', ['pachy', 'galli', 'kentro'], 'Mỏ vẹt, bắn lông gai, lăn tròn húc.'),
  proto: s('Protoceratops', 'plant', 1, 1.8, 11, 7.2, 1.3, .9, .1, 'earth', ['pachy', 'kentro', 'galli'], 'Diềm cổ nhỏ, đào hang rồi trồi lên húc.'),
  raptor: s('Velociraptor', 'meat', 2, 2.7, 42, 12.6, .95, 1.15, 0, 'dark', ['utah', 'carno', 'allo'], 'Vồ, cào liên hoàn, thoắt ra sau lưng.'),
  dilo: s('Dilophosaurus', 'meat', 2, 5.2, 85, 10.8, 1, 1, 0, 'poison', ['cryo', 'allo', 'bary'], 'Hai mào đỏ, phun và rải mưa nọc.'),
  ovi: s('Oviraptor', 'meat', 2, 2.6, 48, 12, 1, 1, 0, 'light', ['bary', 'utah', 'cryo'], 'Ném trứng nổ, quạt lông, ấp tổ hồi máu.'),
  pachy: s('Pachycephalosaurus', 'plant', 2, 4.4, 95, 10.4, 1.15, .95, .1, 'earth', ['anky', 'styra', 'stego'], 'Sọ dày, húc liên hoàn, bổ nứt đất.'),
  galli: s('Gallimimus', 'plant', 2, 4.2, 70, 14.2, 1, .8, 0, 'wind', ['para', 'iguan', 'amarga'], 'Nhanh nhất đảo, để lại vệt gió và lốc.'),
  kentro: s('Kentrosaurus', 'plant', 2, 4.3, 110, 8.6, 1.2, 1, .15, 'metal', ['stego', 'anky', 'amarga'], 'Gai khắp lưng, phóng gai đuổi mục tiêu.'),
  carno: s('Carnotaurus', 'meat', 3, 8, 1500, 13.6, .98, 1.1, .05, 'fire', TOP_M, 'Đôi sừng lửa, càng đánh càng điên.'),
  allo: s('Allosaurus', 'meat', 3, 9.6, 1900, 11.8, 1.05, 1.1, .05, 'metal', TOP_M, 'Hàm như rìu, chém xa, vồ dây chuyền.'),
  cryo: s('Cryolophosaurus', 'meat', 3, 6.8, 1300, 12.2, 1, 1.05, .04, 'ice', TOP_M, 'Mào cong, hơi thở và cột nguyên tố.'),
  bary: s('Baryonyx', 'meat', 3, 9, 1800, 11, 1.08, 1.05, .05, 'water', TOP_M, 'Móc câu kéo mồi, xoáy tử thần.'),
  utah: s('Utahraptor', 'meat', 3, 6, 1100, 14, .92, 1.15, 0, 'volt', TOP_M, 'Lưỡi liềm bay, gọi hai bóng đồng đội.'),
  para: s('Parasaurolophus', 'plant', 3, 9.4, 2100, 12, 1.15, .85, .05, 'light', TOP_P, 'Mào kèn bắn sóng âm, giao hưởng hồi máu.'),
  stego: s('Stegosaurus', 'plant', 3, 7.8, 2600, 8, 1.2, 1.1, .15, 'fire', TOP_P, 'Tấm lưng xoay quanh mình, dội ngược đòn.'),
  anky: s('Ankylosaurus', 'plant', 3, 6.6, 3000, 7.4, 1.25, 1.15, .35, 'earth', TOP_P, 'Pháo đài sống, chùy đuôi xẻ đất.'),
  styra: s('Styracosaurus', 'plant', 3, 6, 2500, 9.6, 1.2, 1.1, .15, 'metal', TOP_P, 'Vương miện gai, dẫn đàn bóng xung phong.'),
  iguan: s('Iguanodon', 'plant', 3, 9.2, 2700, 11, 1.18, 1.05, .08, 'wood', TOP_P, 'Gai ngón cái, võ sĩ cận chiến.'),
  amarga: s('Amargasaurus', 'plant', 3, 10, 2800, 8.4, 1.25, .95, .08, 'volt', TOP_P, 'Hai hàng gai cổ phóng sét, dựng cổng trời.'),
  rex: s('Tyrannosaurus Rex', 'meat', 4, 12.8, 8000, 11.2, 1.1, 1.3, .08, 'fire', [], 'Vua bạo chúa. Hơi thở và mưa thiên thạch.'),
  spino: s('Spinosaurus', 'meat', 4, 14.2, 7600, 10.4, 1.1, 1.15, .05, 'water', [], 'Chúa sông hồ. Sóng lưỡi liềm và xoáy nước.'),
  giga: s('Giganotosaurus', 'meat', 4, 13.4, 8200, 11.6, 1.05, 1.25, .05, 'dark', [], 'Cắn xé tử thần, khát máu thì hóa khổng lồ.'),
  trike: s('Triceratops', 'plant', 4, 8.6, 8200, 10, 1.25, 1.2, .2, 'volt', [], 'Ba sừng bắn lôi thương, diềm làm khiên.'),
  brachio: s('Brachiosaurus', 'plant', 4, 21, 15000, 7.4, 1.3, 1, .1, 'earth', [], 'Khổng lồ. Roi đuôi và cột trụ trời.'),
  theri: s('Therizinosaurus', 'plant', 4, 9.6, 7000, 9.4, 1.12, 1.3, .05, 'wood', [], 'Vuốt dài một mét, lốc vuốt và vườn gai.'),
  lizard: s('Thằn lằn', 'plant', 0, .62, .13, 5, .6, .3, 0, null, [], ''), mammal: s('Thú nhỏ', 'plant', 0, .5, .11, 5.6, .6, .2, 0, null, [], ''),
};
export const IDS = Object.keys(SPECIES);
export const STARTERS = ['compy', 'micro', 'psitta', 'proto'];
export const HP = 2; // everybody can take twice as much as in the first version, because there are three skills now
export const scaleOf = (g, apex = 0) => .62 + .38 * Math.min(1, g) + .25 * Math.min(1, apex);
export const kgOf = (sp, k) => SPECIES[sp].kg * k * k * k;
export const hpOf = (sp, kg) => 24 * Math.pow(kg, .43) * SPECIES[sp].hp * (SPECIES[sp].tier ? HP : 1);
export const dmgOf = (sp, kg) => 6.5 * Math.pow(kg, .4) * SPECIES[sp].dmg;
export const meatOf = (kg) => 1.1 + 2.4 * Math.pow(kg, .56);
export const kgText = (kg) => (kg < 10 ? kg.toFixed(1) + ' kg' : kg < 1000 ? Math.round(kg) + ' kg' : (kg / 1000).toFixed(1) + ' tấn');
export const starter = { meat: 'compy', plant: 'psitta' };
export const biteCd = (sp) => .42 + .012 * SPECIES[sp].len;
export { SKILLS } from './skills.js';
