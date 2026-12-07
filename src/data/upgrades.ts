import type { RewardColorId } from './colors';

export type UpgradeId =
  | 'sharp' | 'quick' | 'crit' | 'glass'
  | 'nimble' | 'lightdash' | 'slip' | 'drunk'
  | 'heart' | 'shell' | 'renew' | 'bloodprice'
  | 'shock' | 'chain' | 'echo' | 'pull';

export interface UpgradeDef {
  id: UpgradeId;
  color: RewardColorId;
  name: string; // Turkish
  tradeoff?: boolean;
  /** Text for the TOTAL effect at the given level (1-3). */
  desc: (level: number) => string;
  /** Optional synergy hint shown on the card. */
  synergy?: string;
}

export const MAX_UPGRADE_LEVEL = 3;

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  // ---- Kırmızı: Saldırı
  sharp: { id: 'sharp', color: 'red', name: 'Keskin Uç', desc: (l) => `+%${12 * l} hasar` },
  quick: { id: 'quick', color: 'red', name: 'Hızlı El', desc: (l) => `-%${10 * l} saldırı aralığı` },
  crit: { id: 'crit', color: 'red', name: 'Kritik Göz', desc: (l) => `+%${8 * l} kritik şansı`, synergy: 'Zincir Vuruş ile: sıçramalar da kritik atar' },
  glass: { id: 'glass', color: 'red', name: 'Cam Kılıç', tradeoff: true, desc: (l) => `+%${35 * l} hasar, -%${20 * l} maks can`, synergy: 'Kabuk ile dengeni bul' },
  // ---- Mavi: Hareket
  nimble: { id: 'nimble', color: 'blue', name: 'Çevik Ayak', desc: (l) => `+%${8 * l} hız` },
  lightdash: { id: 'lightdash', color: 'blue', name: 'Hafif Dash', desc: (l) => `-%${15 * l} dash bekleme` },
  slip: { id: 'slip', color: 'blue', name: 'Kayma İzi', desc: (l) => `dash sonrası 1.5 sn +%${20 * l} saldırı hızı`, synergy: 'Şok Dalgası ile: şok alanı büyür' },
  drunk: { id: 'drunk', color: 'blue', name: 'Hız Sarhoşluğu', tradeoff: true, desc: (l) => `+%${20 * l} hız, -%${10 * l} hasar` },
  // ---- Yeşil: Can
  heart: { id: 'heart', color: 'green', name: 'Kalp', desc: (l) => `+${15 * l} maks can (alırken iyileşirsin)` },
  shell: { id: 'shell', color: 'green', name: 'Kabuk', desc: (l) => `-%${8 * l} alınan hasar`, synergy: 'Cam Kılıç ile dengeni bul' },
  renew: { id: 'renew', color: 'green', name: 'Yenilenme', desc: (l) => `oda geçişinde maks canın %${6 * l}'i kadar iyileş` },
  bloodprice: { id: 'bloodprice', color: 'green', name: 'Kan Bedeli', tradeoff: true, desc: (l) => `öldürünce +${l} can, -%${15 * l} maks can`, synergy: 'Yankı ile: çift vuruş da iyileştirir' },
  // ---- Mor: Özel
  shock: { id: 'shock', color: 'purple', name: 'Şok Dalgası', desc: (l) => `dash bitince çevreye hasar (hasarın %${60 + 30 * (l - 1)}'i)` },
  chain: { id: 'chain', color: 'purple', name: 'Zincir Vuruş', desc: (l) => `kritik vuruş ${l} düşmana daha sıçrar` },
  echo: { id: 'echo', color: 'purple', name: 'Yankı', desc: (l) => `her ${6 - l}. saldırı çift vurur` },
  pull: { id: 'pull', color: 'purple', name: 'Çekim', tradeoff: true, desc: (l) => `ölen düşman patlar (%${50 * l} hasar), -%${10 * l} saldırı hızı` },
};

export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export function upgradesOfColor(color: RewardColorId): UpgradeDef[] {
  return UPGRADE_IDS.map((id) => UPGRADES[id]).filter((u) => u.color === color);
}
