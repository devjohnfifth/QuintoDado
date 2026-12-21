/**
 * A silhueta do Brasil e a projeção que põe cada cidade em cima dela.
 *
 * O contorno anterior era desenhado à mão, ponto a ponto, a partir de
 * uma dúzia de marcos geográficos. Lia como Brasil de longe e como
 * polígono de perto: o Nordeste virava um bico reto e o Sul sumia.
 *
 * Este aqui foi TRAÇADO de uma silhueta de referência (marching squares
 * no bitmap, contorno simplificado por Douglas-Peucker a 2,2px num
 * original de 1200px). São 271 pontos — o bastante pra foz do Amazonas,
 * a ponta do Rio Grande do Sul e o cotovelo do Acre existirem.
 *
 * A PROJEÇÃO é o que importa aqui tanto quanto o desenho. Conferido
 * contra os quatro extremos reais do país, o traçado é equirretangular:
 * o ponto mais a oeste cai em 32,90% da altura e a latitude dele (Serra
 * do Divisor, -7,54°) prevê 32,83%; o mais ao sul cai em 52,50% da
 * largura e o Chuí prevê 52,60%. Erro abaixo de 1%. Então dá pra
 * converter latitude e longitude direto, sem tabela de pontos na mão.
 *
 * É isso que permite `CIDADE_LAT_LON` guardar coordenada de verdade, que
 * qualquer pessoa confere, em vez de números de viewBox inventados.
 */

/** Caixa do viewBox e onde a silhueta se encaixa dentro dela. */
export const MAPA = { largura: 480, altura: 490, x0: 8, y0: 8, w: 464, h: 474.1 } as const;

/** Extremos geográficos do Brasil, que são os limites da silhueta. */
const OESTE = -73.99;
const LESTE = -34.79;
const NORTE = 5.27;
const SUL = -33.75;

/** Latitude/longitude -> unidades do viewBox de `MAPA`. */
export function projetar(lat: number, lon: number): { x: number; y: number } {
  return {
    x: MAPA.x0 + ((lon - OESTE) / (LESTE - OESTE)) * MAPA.w,
    y: MAPA.y0 + ((NORTE - lat) / (NORTE - SUL)) * MAPA.h,
  };
}

export const SILHUETA_BRASIL =
  "M168.8 8.0L166.2 9.3L163.1 14.6L159.2 14.6L157.0 18.1L150.4 19.0L148.6 21.6L142.1 21.6" +
  "L140.3 27.3L135.5 23.3L128.9 25.1L121.0 20.7L116.2 20.3L116.7 22.9L122.8 28.2L122.4 32.1" +
  "L124.5 33.9L126.3 42.2L131.6 42.2L134.6 45.7L125.4 47.4L125.0 51.4L121.9 55.3L118.4 55.8" +
  "L114.9 58.4L112.3 57.9L108.8 63.6L105.7 59.3L100.0 61.5L97.8 59.3L94.3 58.8L91.7 55.8" +
  "L89.1 55.8L89.1 51.8L85.1 43.9L79.4 46.6L78.1 49.2L73.7 49.2L72.4 50.9L57.9 50.1L56.6 52.3" +
  "L57.1 57.9L63.6 58.8L66.3 64.1L61.0 62.8L53.6 65.4L53.1 74.6L59.3 79.0L61.0 82.5L61.0 96.5" +
  "L56.6 123.7L51.4 120.2L44.4 121.0L41.3 125.0L35.6 125.4L22.9 131.1L22.0 136.8L15.0 147.3" +
  "L15.4 151.7L9.8 155.2L10.6 161.4L8.0 164.9L11.9 168.4L12.4 172.7L16.8 177.6L16.8 181.9" +
  "L19.8 183.3L17.2 187.6L26.8 188.5L29.0 195.1L43.9 192.5L47.0 188.1L48.7 188.1L46.6 192.0" +
  "L47.0 205.6L48.7 207.8L55.8 206.0L76.4 207.8L80.3 202.5L88.2 200.8L95.2 193.8L108.3 192.0" +
  "L107.9 202.5L111.0 205.2L109.2 213.1L116.2 217.0L116.7 220.9L122.4 224.9L128.9 223.1" +
  "L140.3 227.1L147.3 226.6L147.3 229.3L150.4 231.0L151.3 233.6L157.0 235.0L158.7 237.2" +
  "L162.2 236.7L165.7 238.5L168.8 241.1L168.8 248.1L171.4 253.8L170.6 255.6L167.5 255.6" +
  "L166.6 256.9L170.6 262.6L170.6 270.5L171.9 271.8L192.9 271.3L191.6 274.4L192.5 283.2" +
  "L199.9 288.0L201.7 293.2L199.9 304.2L195.5 311.2L194.2 316.9L196.4 320.0L198.2 328.3" +
  "L197.3 340.1L201.7 343.2L212.2 343.2L216.1 341.4L223.1 344.5L225.3 349.8L227.1 363.3" +
  "L230.6 365.5L235.0 361.6L236.7 364.2L239.8 364.2L242.8 367.3L241.5 373.4L238.5 378.2" +
  "L238.5 383.1L242.4 383.1L246.8 385.2L248.1 392.3L247.7 399.7L242.8 403.2L232.8 407.2" +
  "L229.3 412.4L221.8 416.8L217.9 424.7L213.5 426.4L203.0 436.9L202.1 440.9L216.1 442.2" +
  "L218.7 445.3L220.1 451.8L225.3 449.7L230.6 453.6L238.0 454.5L241.1 456.7L244.2 461.0" +
  "L253.8 467.6L253.8 471.6L249.9 475.1L249.9 480.3L251.6 482.1L254.7 481.6L259.9 476.8" +
  "L267.4 463.7L282.7 453.2L295.4 430.4L302.4 425.6L304.2 420.3L308.1 418.1L308.1 393.6" +
  "L310.3 391.8L309.9 387.4L315.6 382.2L318.2 377.4L322.6 375.2L329.2 366.4L334.9 366.0" +
  "L340.6 361.1L347.6 361.6L354.1 353.7L359.0 355.9L363.8 351.5L369.0 351.5L372.5 348.4" +
  "L376.5 352.4L385.2 352.8L389.2 348.9L387.9 344.5L389.6 342.7L400.1 338.4L399.7 330.0" +
  "L406.3 322.6L407.6 316.0L412.0 312.5L412.0 303.3L414.6 301.6L414.2 295.0L418.5 290.2" +
  "L420.3 284.9L419.9 275.3L423.4 267.8L423.4 261.3L422.1 259.5L423.4 242.0L421.2 238.9" +
  "L421.6 233.6L424.7 233.2L426.4 229.7L429.1 229.3L434.8 223.6L441.3 215.2L447.5 203.0" +
  "L452.7 200.8L455.8 195.1L467.6 181.5L472.0 170.1L471.1 156.5L467.6 150.4L466.3 137.7" +
  "L464.1 133.7L453.2 134.2L444.8 132.4L438.3 128.1L435.2 121.0L428.2 118.9L424.2 113.2" +
  "L418.1 108.3L415.0 107.0L390.1 106.1L383.9 104.0L375.2 103.5L368.6 99.1L366.0 99.1" +
  "L363.3 101.3L357.6 100.9L356.8 95.2L350.6 89.9L347.1 89.5L343.2 91.2L338.8 86.9L334.0 85.6" +
  "L320.4 76.4L311.2 76.8L294.5 68.5L292.4 64.5L292.4 61.5L294.5 58.8L293.7 50.9L288.0 45.2" +
  "L284.0 44.4L278.3 24.6L272.6 18.1L268.3 19.4L263.9 33.0L253.4 44.4L221.4 39.5L217.0 42.6" +
  "L217.0 48.3L210.0 47.4L204.3 48.7L192.9 55.8L189.4 55.8L182.4 54.0L180.2 47.9L174.9 41.3" +
  "L174.9 33.4L176.7 32.1L176.7 28.6L179.8 26.4L180.2 23.3L177.6 21.6L176.2 18.1L173.6 17.2" +
  "L173.2 9.8L169.2 8.0Z";
