/**
 * Cidades onde o site aceita mesa presencial.
 *
 * Lista fechada de propósito: a página `/presencial` filtra as mesas por
 * ela, então cidade escrita à mão (com acento trocado, abreviação ou UF
 * grudada) sumiria da listagem sem ninguém entender por quê. O formulário
 * oferece só estas e o servidor recusa qualquer outra.
 *
 * O formato é o nome puro da cidade, sem UF — é como o registro que já existe
 * no banco está gravado, e são todas capitais sem ambiguidade. Mudar pra
 * "Cidade - UF" exigiria migrar os dados antigos antes.
 */
export const CIDADES_PRESENCIAIS = [
  "Belo Horizonte",
  "São Paulo",
  "Rio de Janeiro",
  "Fortaleza",
  "Curitiba",
] as const;

export type CidadePresencial = (typeof CIDADES_PRESENCIAIS)[number];

export function ehCidadePresencial(valor: string): valor is CidadePresencial {
  return (CIDADES_PRESENCIAIS as readonly string[]).includes(valor);
}

/** Slug de cada cidade, pro filtro viver na URL sem acento nem espaço. */
export const SLUG_CIDADE: Record<CidadePresencial, string> = {
  "Belo Horizonte": "belo-horizonte",
  "São Paulo": "sao-paulo",
  "Rio de Janeiro": "rio-de-janeiro",
  Fortaleza: "fortaleza",
  Curitiba: "curitiba",
};


/**
 * Onde cada cidade fica, em latitude e longitude de verdade.
 *
 * Antes isto era um par de números no sistema de coordenadas do SVG,
 * calculado à mão uma vez e colado aqui. Dois problemas: ninguém consegue
 * conferir se `x: 334` é mesmo Belo Horizonte, e trocar o desenho do mapa
 * invalidava os cinco pontos em silêncio.
 *
 * Agora guarda o dado real — o que se acha em qualquer fonte — e quem
 * converte pro desenho é `projetar()`, em silhueta-brasil.ts. Mapa novo só
 * precisa de uma projeção nova; as cidades seguem certas.
 *
 * `lado` diz de que lado do ponto o nome é escrito. No Sudeste as capitais
 * caem quase umas sobre as outras: com todos os nomes à direita,
 * "Rio de Janeiro" encostava em "São Paulo".
 *
 * É `Record<CidadePresencial, …>`, e não um objeto solto, PARA QUE O
 * TYPESCRIPT COBRE: cidade nova em `CIDADES_PRESENCIAIS` sem coordenada aqui
 * não compila. Sem isso ela entraria na listagem e sumiria do mapa calada.
 */
export const CIDADE_NO_MAPA: Record<
  CidadePresencial,
  { lat: number; lon: number; lado: "direita" | "esquerda" }
> = {
  Fortaleza: { lat: -3.7319, lon: -38.5267, lado: "direita" },
  "Belo Horizonte": { lat: -19.9167, lon: -43.9345, lado: "direita" },
  "Rio de Janeiro": { lat: -22.9068, lon: -43.1729, lado: "direita" },
  "São Paulo": { lat: -23.5505, lon: -46.6333, lado: "esquerda" },
  Curitiba: { lat: -25.4284, lon: -49.2733, lado: "esquerda" },
};

/** Caminho de volta: slug da URL para o nome gravado no banco. */
export function cidadeDoSlug(slug: string | undefined): CidadePresencial | null {
  if (!slug) return null;
  const achada = CIDADES_PRESENCIAIS.find((c) => SLUG_CIDADE[c] === slug);
  return achada ?? null;
}

/**
 * As cidades atendidas em texto corrido: "A, B, C e D".
 *
 * Existe pra nenhum texto do site repetir essa lista à mão. Quando uma cidade
 * nova entrar em `CIDADES_PRESENCIAIS`, ela aparece sozinha na FAQ, na ajuda
 * do formulário e na seção de cidades atendidas — em vez de quatro textos
 * ficarem desatualizados em silêncio, que é o que acontecia antes.
 */
export function listaDeCidades(cidades: readonly string[] = CIDADES_PRESENCIAIS): string {
  if (cidades.length === 0) return "";
  if (cidades.length === 1) return cidades[0];
  return `${cidades.slice(0, -1).join(", ")} e ${cidades[cidades.length - 1]}`;
}
