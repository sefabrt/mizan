import type { LocalizedText } from "./types";

export interface ChartGuide {
  whatItShows: LocalizedText;
  whyItMatters: LocalizedText;
  howToRead: {
    tr: string[];
    en: string[];
  };
  watchOut: LocalizedText;
}

export const CHART_GUIDES: Record<string, ChartGuide> = {
  policy_rate_vs_cpi: {
    whatItShows: {
      tr: "TCMB'nin bir hafta vadeli repo politika faizi, bankaların fiilen fonlandığı Ağırlıklı Ortalama Fonlama Maliyeti (AOFM), gecelik faiz koridorunun alt-üst sınırları ve yıllık manşet TÜFE enflasyonunu (2025=100) tek zaman ekseninde karşılaştırır.",
      en: "Compares the CBRT 1-week repo policy rate, the effective Weighted Average Funding Cost (WAFC), the overnight interest rate corridor (borrowing/lending), and annual headline CPI inflation (2025=100) on a single timeline.",
    },
    whyItMatters: {
      tr: "Para politikası duruşunu ve aktarım mekanizmasının ilk halkasını ölçer. Yalnızca manşet politika faizine bakmak yetmez; merkez bankasının likidite yönetimiyle piyasayı hangi efektif faizden fonladığı, gerçek sıkılık derecesini belirler.",
      en: "Tracks the headline monetary stance and the first link in policy transmission. The policy rate alone does not capture tightness — where the central bank actually prices liquidity inside the corridor sets effective funding conditions.",
    },
    howToRead: {
      tr: [
        "AOFM'nin politika faizinin üzerine çıkıp üst banda (borç verme faizine) yaklaşması, manşet faiz artırmadan yapılan örtük sıkılaşmaya işaret eder.",
        "Politika faizinin yıllık TÜFE'nin üzerinde seyretmesi pozitif geçmişe dönük (ex-post) nominal yastık anlamına gelir; ancak ileriye dönük sıkılık için beklenen enflasyonla kıyaslanmalıdır.",
        "Gölgeli dönem bantları, farklı para politikası rejimlerindeki faiz–enflasyon tepki hızını karşılaştırmayı kolaylaştırır.",
      ],
      en: [
        "WAFC drifting above the policy rate toward the upper lending ceiling signals stealth tightening via liquidity management without a headline rate hike.",
        "A policy rate sitting above YoY CPI implies a positive backward-looking cushion, though forward stance should be judged against expected inflation.",
        "Shaded regime bands help compare how quickly policy responded to inflation across distinct monetary policy eras.",
      ],
    },
    watchOut: {
      tr: "Grafikteki AOFM aylık ortalamadır; günlük likidite fazlası veya açığı dönemlerinde üstteki canlı şeritteki günlük AOFM ve TLREF oranları aylık ortalamadan geçici olarak ayrışabilir.",
      en: "The chart plots monthly average WAFC; during sudden liquidity swings, the live daily WAFC and TLREF values in the header strip can temporarily diverge from the monthly series.",
    },
  },

  real_rates_spread: {
    whatItShows: {
      tr: "Basit çıkarma yerine tam Fisher denklemiyle hesaplanan beklenen (ex-ante) ve gerçekleşen (ex-post) reel politika faizi ile ≤3 ay vadeli TL mevduat reel getirisini gösterir. İkinci sekme ise piyasa katılımcıları, reel sektör ve hanehalkının 12 aylık enflasyon beklentilerini ayrıştırır.",
      en: "Plots exact Fisher-adjusted ex-ante and ex-post real policy rates alongside the ≤3-month TRY deposit real rate. The second tab separates 12-month-ahead inflation expectations across market participants, the real sector, and households.",
    },
    whyItMatters: {
      tr: "Tasarruf sahibinin TL'de mi yoksa döviz/altında mı kalacağını, hanehalkı ve şirketlerin ise borçlanıp harcama iştahını belirleyen asıl fiyat nominal faiz değil, reel faizdir.",
      en: "Real — not nominal — interest rates govern whether savers hold local currency versus FX or gold, and how aggressively households and firms borrow and spend.",
    },
    howToRead: {
      tr: [
        "Ex-ante reel mevduat faizinin 0% çizgisinin üzerinde ve istikrarlı kalması, TL'ye dönüşü (ters dolarizasyonu) destekler.",
        "Ex-ante reel faiz ile ex-post reel faiz arasındaki açılma, piyasanın önümüzdeki 12 ayda hızlı bir dezenflasyon fiyatlayıp fiyatlamadığını gösterir.",
        "Beklentiler sekmesinde hanehalkı ile piyasa katılımcıları arasındaki geniş makas, fiyatlama davranışlarında beklenti katılığının sürdüğüne işaret eder.",
      ],
      en: [
        "Sustained positive ex-ante real deposit rates above the 0% line anchor local-currency savings and support de-dollarization.",
        "The gap between ex-ante and ex-post real rates captures how much disinflation markets expect over the coming 12 months.",
        "In the expectations tab, a wide gap between households and market participants points to sticky, unanchored price-setting behavior.",
      ],
    },
    watchOut: {
      tr: "Yüksek enflasyon rejimlerinde basit 'faiz eksi enflasyon' hesabı reel getiriyi olduğundan yüksek gösterir; burada kesin Fisher formülü ((1+i)/(1+π)−1)×100 kullanılmıştır. Gösterilen mevduat faizi brüttür; stopaj kesintisi net getiriyi düşürür.",
      en: "Simple subtraction (i − π) overstates real rates when inflation is high; this series uses the exact Fisher formula ((1+i)/(1+π)−1)×100. Deposit rates are gross of withholding tax (stopaj).",
    },
  },

  cpi_yoy_vs_sa_mom: {
    whatItShows: {
      tr: "Yıllık manşet TÜFE'yi, mevsim etkilerinden arındırılmış (MA) aylık enflasyon eğilimini, 3 aylık yıllıklandırılmış ivmeyi ve gıda/enerji oynaklığından arındırılmış Çekirdek B ile C göstergelerini bir arada sunar.",
      en: "Pairs annual headline CPI with the seasonally adjusted (SA) monthly trend, the 3-month annualized momentum, and Core B and Core C gauges that strip out volatile components.",
    },
    whyItMatters: {
      tr: "Yıllık enflasyon 12 ay önceki fiyat sıçramalarından (baz etkisi) güçlü biçimde etkilenir. Merkez bankası ve kurumsal ekonomistler dezenflasyonun hızını esas olarak aylık ana eğilimden okur.",
      en: "Annual CPI is heavily distorted by base effects from 12 months earlier. Central banks and macro desks judge the true pace of disinflation from monthly seasonally adjusted momentum.",
    },
    howToRead: {
      tr: [
        "3 aylık yıllıklandırılmış çizginin yıllık manşet TÜFE'nin altına inmesi, enflasyon ivmesinin yıllık rakamın gösterdiğinden daha hızlı yavaşladığını ortaya koyar.",
        "Aylık görünümde Çekirdek C'nin manşet TÜFE'nin altında kalması, yüksek aylık baskının geçici gıda veya enerji şoklarından geldiğini düşündürür.",
        "Tek bir ayın sıçraması yerine 3 aylık ardışık seyir takip edilmelidir.",
      ],
      en: [
        "When the 3-month annualized line drops below YoY headline CPI, underlying inflation is cooling faster than the annual rate suggests.",
        "Core C running below headline SA MoM indicates monthly upside surprises are driven mostly by temporary food or energy shocks.",
        "Track multi-month streaks rather than reacting to a single monthly release.",
      ],
    },
    watchOut: {
      tr: "Mevsimsel düzeltme istatistiksel model çıktısıdır; yeni ay verisi eklendikçe geçmiş birkaç aylık MA değerlerinde küçük geriye dönük revizyonlar oluşabilir.",
      en: "Seasonally adjusted series are model-estimated and subject to minor historical revisions as new monthly observations are added.",
    },
  },

  goods_vs_services_inflation: {
    whatItShows: {
      tr: "Yıllık enflasyonu Mallar, Hizmet, Kira, Çekirdek B ve Çekirdek C alt kırılımlarına ayırır. İkinci sekme ise Hizmet − Mal enflasyon makasını yüzde puan (pp) cinsinden ölçer.",
      en: "Breaks annual inflation down into Goods, Services, Rent, Core B, and Core C. The second tab measures the Services − Goods spread in percentage points (pp).",
    },
    whyItMatters: {
      tr: "Mal fiyatları döviz kuru ve küresel emtiaya hızlı tepki verirken hizmet fiyatları (özellikle kira, eğitim, lokanta) ücret geçişkenliği ve geriye dönük fiyatlama yüzünden çok daha yapışkandır.",
      en: "Goods prices react quickly to exchange rates and global commodities, while services (notably rent, education, and dining) exhibit strong inertia driven by wages and backward-looking indexation.",
    },
    howToRead: {
      tr: [
        "Hizmet − Mal makasının yüksek ve yatay kalması, dezenflasyonun büyük ölçüde kur istikrarından beslendiğini ancak yurt içi fiyat katılığının henüz kırılmadığını gösterir.",
        "Kira enflasyonundaki eğimin aşağı dönmesi, geriye dönük sözleşme endekslemesinin sönümlenmeye başladığına dair güçlü bir işarettir.",
        "Mal ve hizmet çizgilerinin birbirine yaklaşması, fiyat istikrarının tabana yayıldığına işaret eder.",
      ],
      en: [
        "A wide, stubborn Services − Goods spread suggests disinflation is mainly FX-anchored rather than broad-based across domestic services.",
        "A turn lower in rent inflation signals that backward-looking contract indexation is finally easing.",
        "Convergence between the goods and services curves indicates a more durable, broad-based disinflation path.",
      ],
    },
    watchOut: {
      tr: "Ocak ve eylül gibi dönemlerdeki eğitim tarifeleri, asgari ücret güncellemeleri ve yönetilen/yönlendirilen fiyat ayarlamaları hizmet serisinde iç talepten bağımsız basamak sıçramaları yaratabilir.",
      en: "Calendar resets in January and September — wage adjustments, tuition rules, and administered prices — can produce step-changes in services independent of current demand.",
    },
  },

  credit_growth: {
    whatItShows: {
      tr: "Aylık görünümde TÜFE ile reel hâle getirilmiş yıllık yurt içi kredi büyümesini (toplam, şirketler ve hanehalkı) sunar. İkinci sekme ise haftalık verilerden hesaplanan 13 haftalık yıllıklandırılmış nominal kredi ivmesini (tüketici, bireysel kart, ticari TL ve YP) takip eder.",
      en: "The monthly view plots CPI-deflated real domestic credit growth (YoY) for total, corporate, and household segments. The weekly tab tracks 13-week annualized nominal momentum across consumer, personal card, TRY commercial, and FX commercial loans.",
    },
    whyItMatters: {
      tr: "Kredi hacmi, faiz kararlarının reel iç talebe, konut/tüketim harcamalarına ve ithalat yoluyla cari dengeye ulaştığı en kritik aktarım kanalıdır.",
      en: "Credit is the primary transmission bridge linking interest rate decisions to domestic demand, household spending, and import-driven external balances.",
    },
    howToRead: {
      tr: [
        "Aylık reel kredi büyümesinin 0% altında kalması, enflasyon dikkate alındığında bilançolarda gerçek bir daralmaya (sıkı finansal koşullara) işaret eder.",
        "13 haftalık yıllıklandırılmış ivme, dönüm noktalarını yıllık (YoY) oranlardan aylar önce yakalar.",
        "TL ticari krediler yavaşlarken YP ticari kredilerin hızlanması, şirketlerin düşük faizli döviz borçlanmasına yöneldiğini gösterir.",
      ],
      en: [
        "Monthly real credit growth below 0% confirms genuine balance-sheet tightening after stripping out inflation.",
        "The 13-week annualized gauge detects cyclical turning points months before standard YoY growth rates.",
        "Accelerating FX commercial loans alongside restrained TRY lending reveals borrowing substitution into foreign currency.",
      ],
    },
    watchOut: {
      tr: "Haftalık 13H ivme sekmesi nominaldir (enflasyondan arındırılmamıştır) ve YP ticari kredilerin TL karşılığı kur hareketlerinden etkilenir; döviz oynaklığının yüksek olduğu haftalarda kur etkisi hesaba katılmalıdır.",
      en: "The weekly 13W momentum tab is nominal (not CPI-deflated) and TRY-equivalent FX loans move with the exchange rate; always check spot FX swings when reading commercial FX jumps.",
    },
  },

  dollarization_composition: {
    whatItShows: {
      tr: "Toplam mevduat içinde yabancı para (DTH) payını gerçek ve tüzel kişiler ayrımında izler. Ek sekmeler, Kur Korumalı Mevduat'ın (KKM) 2021 sonrası tarihsel seyrini ve parite/altın etkisinden arındırılmış haftalık DTH akımlarını gösterir.",
      en: "Monitors the share of foreign-currency (FX) deposits in total deposits across households and corporates. Secondary tabs trace historical KKM balances since 2021 and parity-adjusted weekly FX deposit flows.",
    },
    whyItMatters: {
      tr: "Yüksek dolarizasyon, merkez bankasının TL faiz kanalıyla iç talebi yönlendirme gücünü zayıflatır ve bankacılık bilançolarının kur şoklarına duyarlılığını artırır.",
      en: "High dollarization blunts monetary policy transmission through local-currency rates and increases banking-system sensitivity to exchange-rate shocks.",
    },
    howToRead: {
      tr: [
        "DTH payının düşerken 4 haftalık arındırılmış DTH akımının eksiye geçmesi, yalnızca kur/faiz farkından değil gerçek bir TL'ye dönüş eğiliminden kaynaklanan ters dolarizasyonu kanıtlar.",
        "Gerçek kişi ve tüzel kişi ayrımı; hane tasarruf güveniyle şirketlerin ithalat/dış borç kaynaklı işletme sermayesi ihtiyacını birbirinden ayırır.",
        "KKM sekmesi, olağanüstü kur korumalı dönemden standart TL mevduata geçişin hızını özetler.",
      ],
      en: [
        "A falling FX deposit share paired with negative 4-week adjusted flows confirms genuine de-dollarization rather than mere exchange-rate arithmetic.",
        "Separating households from corporates distinguishes savings sentiment from working-capital FX hedging and trade finance needs.",
        "The KKM tab tracks the unwind pace from FX-protected schemes back into conventional TRY deposits.",
      ],
    },
    watchOut: {
      tr: "Ham dolar cinsinden DTH toplamları, yurt içi alım-satım olmasa bile EUR/USD paritesi ve ons altın fiyatından etkilenir. Bu nedenle haftalık akım sekmesinde özellikle parite arındırılmış değişimler kullanılır.",
      en: "Headline USD-denominated FX deposit stocks shift purely with EUR/USD parity and gold prices. The weekly flows tab uses parity-adjusted flows to isolate actual buying or selling.",
    },
  },

  reer_zscore: {
    whatItShows: {
      tr: "TCMB'nin TÜFE ve ÜFE bazlı Reel Efektif Döviz Kuru (REER, 2025=100) endekslerini ve bu serilerin 1994'ten bugüne uzun dönem ortalamasından kaç standart sapma (σ) uzaklaştığını gösteren Z-skorlarını sunar.",
      en: "Plots the CBRT CPI- and PPI-based Real Effective Exchange Rate (REER, 2025=100) alongside long-run Z-scores measuring distance from the 1994–present sample mean in standard deviations (σ).",
    },
    whyItMatters: {
      tr: "Enflasyon farkları ve ticaret ortaklarının kurları hesaba katıldığında TL'nin reel fiyat rekabet gücünü ölçer; hem ihracatçı marjlarını hem de ithalat kaynaklı enflasyon baskısını doğrudan etkiler.",
      en: "Measures Türkiye's real price competitiveness against major trading partners after adjusting for inflation differentials — shaping both exporter margins and imported disinflation.",
    },
    howToRead: {
      tr: [
        "0 σ çizgisinin üzerindeki değerler TL'nin tarihsel ortalamasına kıyasla reel olarak daha değerli (pahalı) olduğunu; negatif Z-skoru ise ortalamadan ucuz/rekabetçi olduğunu gösterir.",
        "REER'in yükselmesi ithal mal enflasyonunu baskılayarak dezenflasyona yardımcı olurken, ihracat rekabetçiliğini ve turizm fiyat avantajını zorlayabilir.",
        "TÜFE ve ÜFE bazlı serilerin açılması, yurt içi hizmet enflasyonu ile dış ticarete konu sanayi maliyetleri arasındaki farkı yansıtır.",
      ],
      en: [
        "Readings above 0 σ indicate a stronger (more expensive) lira relative to its long-run average; negative Z-scores indicate a historically weaker/more competitive currency.",
        "A rising REER helps cool imported inflation and aid disinflation, but can squeeze export price competitiveness and tourism cost advantage.",
        "Divergence between CPI- and PPI-based REER reflects gaps between domestic services inflation and traded-goods industrial costs.",
      ],
    },
    watchOut: {
      tr: "Baz yılı 2025=100'e taşındığı için endeksin 100 olması tarihsel ortalama anlamına gelmez; 2025 ortalamasını ifade eder. Tarihsel ucuzluk/pahalılık kıyaslamasında endeks düzeyi yerine Z-skoru sekmesi esas alınmalıdır.",
      en: "Because the base year is reset to 2025=100, an index level of 100 represents the 2025 average — not the long-run historical mean. Use the Z-score tab for historical valuation comparisons.",
    },
  },

  core_current_account_12m: {
    whatItShows: {
      tr: "12 aylık birikimli toplam cari dengeyi enerji hariç, altın hariç ve her ikisinin de dışlandığı çekirdek cari denge ile karşılaştırır. İkinci sekme aylık ham gerçekleşmeleri sunar.",
      en: "Compares the 12-month rolling headline current account balance against ex-energy, ex-gold, and core (ex-gold & energy) balances. The second tab displays raw monthly prints.",
    },
    whyItMatters: {
      tr: "Türkiye ekonomisinin yapısal dış ticaret ve hizmet rekabetçiliğini, kontrol dışı küresel enerji fiyatlarından ve yurt içi altın talebindeki ani dalgalanmalardan ayırarak görmeyi sağlar.",
      en: "Separates structural external competitiveness in manufacturing and tourism from volatile global energy bills and domestic bullion (gold) hoarding swings.",
    },
    howToRead: {
      tr: [
        "Toplam cari denge açık verirken (0 çizgisinin altı) altın ve enerji hariç çekirdek dengenin belirgin fazla vermesi, açığın büyük ölçüde yapısal ihracat zayıflığından değil enerji ve altın ithalatından kaynaklandığını gösterir.",
        "Çekirdek dengede daralma varsa, aşırı değerli kur veya güçlü iç talep ithalatı uyarıyor demektir.",
        "12 aylık birikimli çizgi yıllık dış finansman ihtiyacının yönünü pürüzsüz biçimde özetler.",
      ],
      en: [
        "A headline deficit paired with a solid core surplus indicates the external gap stems mainly from energy imports and gold demand rather than weak underlying exports.",
        "A narrowing core surplus flags eroding competitiveness or surging domestic-demand-led goods imports.",
        "The 12-month rolling curve smoothly summarizes the economy's annualized external financing requirement.",
      ],
    },
    watchOut: {
      tr: "Aylık cari denge yaz aylarında turizm gelirleri nedeniyle güçlü fazla, kış aylarında ise enerji faturalarıyla açık vermeye yatkındır; ana eğilim için aylık çubuklar yerine 12 aylık birikimli sekmeye bakın.",
      en: "Monthly balances are strongly seasonal — typically swinging into surplus during peak summer tourism and deficit in winter energy months. Rely on the 12M rolling view for underlying trends.",
    },
  },

  supply_vs_demand_gap: {
    whatItShows: {
      tr: "Tüketim talebinin yüksek frekanslı göstergesi olan reel kart harcamalarını (TÜFE ile arındırılmış), sanayinin arz/güven cephesindeki Kapasite Kullanım Oranı (KKO, MA) ve Reel Kesim Güven Endeksi (RKGE, MA) ile ortak Z-skoru ölçeğinde kıyaslar.",
      en: "Places real card spending (CPI-deflated demand proxy) against manufacturing Capacity Utilization (CUR, SA) and the Real Sector Confidence Index (RSCI, SA) on a standardized Z-score scale.",
    },
    whyItMatters: {
      tr: "Çeyreklik GSYH açıklanmadan önce üretim açığının yönünü yüksek frekansta izlemeye yarayan bir denge göstergesidir; iç talebin üretim kapasitesini aşıp aşmadığını ölçer.",
      en: "Serves as a high-frequency output-gap proxy ahead of quarterly GDP releases — signaling whether domestic consumption is outrunning industrial capacity.",
    },
    howToRead: {
      tr: [
        "Reel kart harcaması Z-skorunun KKO ve RKGE çizgilerinin belirgin üzerinde kalması, enflasyonu canlı tutan aşırı iç talep ayrışmasına işaret eder.",
        "Üç göstergenin de 0 σ civarına veya altına yakınsaması, arz ve talep arasında makroekonomik dengelenmenin ilerlediğini gösterir.",
        "Orijinal birim sekmesinde RKGE'nin 100 eşiğinin üzerinde olması sanayicide iyimser beklentiyi temsil eder.",
      ],
      en: [
        "Demand Z-scores holding well above CUR and RSCI indicate excess domestic demand that keeps upward pressure on core inflation and imports.",
        "Convergence of all three lines toward or below 0 σ signals ongoing macroeconomic rebalancing.",
        "In the native-units tab, RSCI readings above 100 denote net optimism among manufacturers.",
      ],
    },
    watchOut: {
      tr: "Nakit kullanımından kredi/banka kartına yapısal geçiş ve kart limit artışları, reel kart harcaması büyümesinin gerçek fiziki tüketim hacmini bir miktar olduğundan yüksek göstermesine neden olabilir.",
      en: "Structural cash-to-card migration and credit-limit expansions can cause deflated card spending to slightly overstate actual physical consumption volume.",
    },
  },

  gdp_growth_contributions: {
    whatItShows: {
      tr: "Çeyreklik yıllık reel GSYH büyümesini harcama yönlü bileşenlerin yüzde puan (pp) katkılarına ayırır: Özel Tüketim, Sabit Sermaye Yatırımları (GFCF), Kamu Tüketimi, Net İhracat ile Stok + Zincirleme Farkı.",
      en: "Decomposes quarterly YoY real GDP growth into expenditure-side percentage-point (pp) contributions: Private Consumption, Fixed Investment (GFCF), Government Consumption, Net Exports, and Inventories + Chain-Link Residual.",
    },
    whyItMatters: {
      tr: "Aynı büyüme hızını yakalayan iki ekonomi, büyümenin kompozisyonuna göre çok farklı enflasyon ve cari açık riskleri taşır. Sürdürülebilir büyüme için tüketim tek başına yeterli değildir.",
      en: "Two economies posting identical headline GDP growth face very different inflation and external balance trajectories depending on whether expansion is fueled by consumption or net exports and investment.",
    },
    howToRead: {
      tr: [
        "Büyümenin ağırlıklı olarak özel tüketim çubuğundan gelmesi, iç talep kaynaklı ısınma ve enflasyon/ithalat baskısı anlamına gelebilir.",
        "Net ihracat ve yatırımların katkısının yükselmesi, dış dengelenmeyi destekleyen daha sağlıklı bir büyüme kompozisyonuna işaret eder.",
        "Siyah çizgi toplam yıllık GSYH büyümesini verir; çubukların sıfırın altında olması ilgili kalemin büyümeyi aşağı çektiğini gösterir.",
      ],
      en: [
        "Growth overwhelmingly carried by private consumption points to domestic-demand heat and potential inflation/import pressure.",
        "Rising positive contributions from net exports and fixed investment indicate healthier rebalancing.",
        "The black line marks headline YoY GDP growth; bars below zero reflect components dragging headline growth down.",
      ],
    },
    watchOut: {
      tr: "TÜİK zincirlenmiş hacim endeksi kullandığından, referans yıl dışındaki çeyreklerde alt kalemlerin toplamı doğrudan GSYH'ye eşitlenmez. 'Stok + Zincir Farkı' çubuğu hem stok değişimlerini hem de bu matematiksel artık farkı içerir.",
      en: "Because chain-linked volume indices are non-additive outside the reference year, the 'Inventories & Residual' bar absorbs both actual stock changes and the mathematical chain-linking discrepancy.",
    },
  },
};