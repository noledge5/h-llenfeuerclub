/** Compare form of a German word: lower case, no umlauts ("Rettungswürfe", "rettungswuerfe" and "Rettungswurfe" are the same). */
export const fold = (s: string) => s.toLowerCase().normalize('NFC')
  .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
  .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
