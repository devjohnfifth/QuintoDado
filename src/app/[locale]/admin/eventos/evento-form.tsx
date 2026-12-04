"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { BannerUpload } from "@/components/site/banner-upload";
import { SecaoForm } from "../secao-form";
import { BarraSalvar } from "../barra-salvar";
import { criarEventoAction, atualizarEventoAction } from "./actions";
import { MestrePicker, type MestreSelecionado } from "./mestre-picker";
import { exigeChavePix } from "@/lib/eventos/ingresso";

export type TipoIngressoExistente = {
  id?: string;
  nome: string;
  descricao: string;
  precoReais: number;
  limiteMesas: number | null;
  quantidadeMaxima: number | null;
};

export type ApoiadorExistente = { nome: string; logoUrl: string; link: string };
export type AtracaoExistente = { horario: string; titulo: string; descricao: string };

export type EventoExistente = {
  titulo: string;
  subtitulo: string;
  descricao: string;
  modalidade: "presencial" | "online";
  cidadeUf: string;
  local: string;
  dataInicio: string;
  dataFim: string;
  horarioInicio: string;
  horarioFim: string;
  chavePix: string;
  whatsappConfirmacao: string;
  capacidadeMaxima: number | null;
  bannerUrl: string | null;
  tipos: TipoIngressoExistente[];
  imagens: string[];
  apoiadores: ApoiadorExistente[];
  atracoes: AtracaoExistente[];
  mestres: MestreSelecionado[];
};

const TIPO_VAZIO: TipoIngressoExistente = {
  nome: "",
  descricao: "",
  precoReais: 0,
  limiteMesas: null,
  quantidadeMaxima: null,
};
const APOIADOR_VAZIO: ApoiadorExistente = { nome: "", logoUrl: "", link: "" };
const ATRACAO_VAZIA: AtracaoExistente = { horario: "", titulo: "", descricao: "" };

export function EventoForm({
  eventoId,
  eventoExistente,
}: {
  eventoId?: string;
  eventoExistente?: EventoExistente;
}) {
  const editando = Boolean(eventoId && eventoExistente);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  /* Modalidade em estado, não só no formulário: ela esconde cidade e local
     na hora, e sem isso o admin preenche endereço num evento online e só
     descobre que não valia quando o banco recusa. */
  const [modalidade, setModalidade] = useState<"presencial" | "online">(
    eventoExistente?.modalidade ?? "presencial",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [sujo, setSujo] = useState(false);
  const [bannerUrl, setBannerUrl] = useState<string | null>(eventoExistente?.bannerUrl ?? null);
  const [publicarAgora, setPublicarAgora] = useState(true);
  const [tipos, setTipos] = useState<TipoIngressoExistente[]>(
    eventoExistente?.tipos && eventoExistente.tipos.length > 0 ? eventoExistente.tipos : [{ ...TIPO_VAZIO }],
  );
  /*
   * Evento gratuito: um interruptor, não uma inferência de preço.
   *
   * Dava pra deduzir "é grátis" de todos os tipos valerem zero, mas aí o
   * formulário continuaria pedindo preço e chave Pix na tela, e o admin
   * teria que digitar 0 em cada ingresso pra descobrir que os campos de
   * pagamento sumiram. Dizer antes é mais curto e mais honesto.
   *
   * Na edição, nasce ligado quando o evento já é 100% gratuito — é a mesma
   * regra do `exigeChavePix`, pra tela e banco não discordarem.
   */
  const [eventoGratuito, setEventoGratuito] = useState(
    eventoExistente ? !exigeChavePix(eventoExistente.tipos.map((t) => Math.round(t.precoReais * 100))) : false,
  );
  const [imagens, setImagens] = useState<string[]>(eventoExistente?.imagens ?? []);
  const [apoiadores, setApoiadores] = useState<ApoiadorExistente[]>(eventoExistente?.apoiadores ?? []);
  const [atracoes, setAtracoes] = useState<AtracaoExistente[]>(eventoExistente?.atracoes ?? []);
  const [mestres, setMestres] = useState<MestreSelecionado[]>(eventoExistente?.mestres ?? []);

  function alterarTipo(i: number, campo: keyof TipoIngressoExistente, valor: string | number | null) {
    setTipos((atual) => atual.map((t, idx) => (idx === i ? { ...t, [campo]: valor } : t)));
  }

  function removerTipo(i: number) {
    setTipos((atual) => atual.filter((_, idx) => idx !== i));
  }

  function alterarApoiador(i: number, campo: keyof ApoiadorExistente, valor: string) {
    setApoiadores((atual) => atual.map((a, idx) => (idx === i ? { ...a, [campo]: valor } : a)));
  }

  function alterarAtracao(i: number, campo: keyof AtracaoExistente, valor: string) {
    setAtracoes((atual) => atual.map((a, idx) => (idx === i ? { ...a, [campo]: valor } : a)));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    const formData = new FormData(e.currentTarget);

    const input = {
      titulo: formData.get("titulo"),
      subtitulo: formData.get("subtitulo") || undefined,
      descricao: formData.get("descricao"),
      modalidade,
      cidadeUf: formData.get("cidadeUf") || undefined,
      local: formData.get("local") || undefined,
      dataInicio: formData.get("dataInicio"),
      dataFim: formData.get("dataFim") || undefined,
      horarioInicio: formData.get("horarioInicio") || undefined,
      horarioFim: formData.get("horarioFim") || undefined,
      // Gratuito não manda chave nem WhatsApp de confirmação: não há o que
      // confirmar, e um resto de chave de antes do interruptor apareceria
      // pra quem pegasse ingresso, como se houvesse algo a pagar.
      chavePix: eventoGratuito ? undefined : formData.get("chavePix") || undefined,
      whatsappConfirmacao: eventoGratuito ? undefined : formData.get("whatsappConfirmacao") || undefined,
      capacidadeMaxima: formData.get("capacidadeMaxima") || undefined,
      bannerUrl,
      publicarAgora,
      // Zera na saída, não no estado: assim quem desligar o interruptor
      // recupera os preços que tinha digitado, em vez de achar que o
      // formulário os apagou.
      tipos: eventoGratuito ? tipos.map((t) => ({ ...t, precoReais: 0 })) : tipos,
      imagens: imagens.map((url) => ({ url })),
      apoiadores: apoiadores
        .filter((a) => a.nome.trim() && a.logoUrl)
        .map((a) => ({ nome: a.nome, logoUrl: a.logoUrl, link: a.link || undefined })),
      atracoes: atracoes
        .filter((a) => a.titulo.trim())
        .map((a) => ({ horario: a.horario || undefined, titulo: a.titulo, descricao: a.descricao || undefined })),
      mestres: mestres.map((m) => ({ usuarioId: m.id })),
    };

    startTransition(async () => {
      const resultado = editando
        ? await atualizarEventoAction(eventoId!, input)
        : await criarEventoAction(input);
      if (!resultado.ok) {
        setErro(resultado.error);
        return;
      }
      router.push(`/admin/eventos/${editando ? eventoId : ""}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} onChange={() => setSujo(true)} className="mt-6 space-y-5">
      <SecaoForm titulo="O evento" descricao="O que aparece no card e no topo da página.">
      <div className="space-y-2">
        <Label htmlFor="titulo">Título do evento</Label>
        <Input id="titulo" name="titulo" required maxLength={120} defaultValue={eventoExistente?.titulo} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="subtitulo">Subtítulo</Label>
        <Input
          id="subtitulo"
          name="subtitulo"
          maxLength={160}
          placeholder="Uma frase curta que resume o evento"
          defaultValue={eventoExistente?.subtitulo}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="descricao">Descrição</Label>
        <Textarea
          id="descricao"
          name="descricao"
          required
          maxLength={4000}
          rows={6}
          defaultValue={eventoExistente?.descricao}
        />
      </div>

      <div className="space-y-2">
        <Label>Imagem de capa</Label>
        <BannerUpload value={bannerUrl} onChange={setBannerUrl} bucket="event-banners" />
      </div>
      </SecaoForm>


      <SecaoForm titulo="Onde e quando" descricao="Modalidade, local, data e horário.">
      <div className="space-y-2">
        <Label>Modalidade</Label>
        <div className="flex flex-wrap gap-2">
          {(["presencial", "online"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModalidade(m)}
              aria-pressed={modalidade === m}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 ${
                modalidade === m
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {m === "presencial" ? "Presencial" : "Online"}
            </button>
          ))}
        </div>
      </div>

      {/* Cidade e local só existem no presencial. No online o banco recusa
          os dois preenchidos, e um endereço num evento online só confunde
          quem lê a página. Onde acontece ("no Discord da comunidade") vai na
          descrição, que é texto livre. */}
      {modalidade === "presencial" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="cidadeUf">Cidade</Label>
            <Input
              id="cidadeUf"
              name="cidadeUf"
              required
              maxLength={80}
              placeholder="Belo Horizonte - MG"
              defaultValue={eventoExistente?.cidadeUf}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="local">Local</Label>
            <Input
              id="local"
              name="local"
              maxLength={160}
              placeholder="Endereço ou nome do espaço"
              defaultValue={eventoExistente?.local}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="dataInicio">Data</Label>
          <Input
            id="dataInicio"
            name="dataInicio"
            type="date"
            required
            defaultValue={eventoExistente?.dataInicio}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="dataFim">Data final (se durar mais de um dia)</Label>
          <Input id="dataFim" name="dataFim" type="date" defaultValue={eventoExistente?.dataFim} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="horarioInicio">Horário de início</Label>
          <Input
            id="horarioInicio"
            name="horarioInicio"
            type="time"
            defaultValue={eventoExistente?.horarioInicio}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="horarioFim">Horário de término</Label>
          <Input id="horarioFim" name="horarioFim" type="time" defaultValue={eventoExistente?.horarioFim} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="capacidadeMaxima">Vagas limitadas (opcional)</Label>
          <Input
            id="capacidadeMaxima"
            name="capacidadeMaxima"
            type="number"
            min={1}
            placeholder="Deixe em branco pra não limitar"
            defaultValue={eventoExistente?.capacidadeMaxima ?? undefined}
          />
        </div>
      </div>
      </SecaoForm>


      <SecaoForm titulo="Ingressos" descricao="Quem entra, quanto custa e por onde o pagamento é confirmado.">
      {/* O interruptor vem ANTES de tudo: é ele que decide se o resto desta
          seção existe. Pedir preço e chave Pix pra depois escondê-los seria
          fazer o admin preencher o que vai ser jogado fora. */}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 transition-colors hover:border-primary/40">
        <input
          type="checkbox"
          checked={eventoGratuito}
          onChange={(e) => setEventoGratuito(e.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-[var(--qd-primaria)]"
        />
        <span className="space-y-1">
          <span className="block text-sm font-medium">Evento gratuito</span>
          <span className="block text-xs text-muted-foreground">
            Sem preço e sem chave Pix. Quem pegar ingresso entra já confirmado, na hora, sem passar
            pela sua fila de aprovação.
          </span>
        </span>
      </label>

      {!eventoGratuito && (
      <div className="space-y-3 rounded-xl border border-border p-4">
        <p className="text-sm font-medium">Confirmação de pagamento</p>
        <p className="text-xs text-muted-foreground">
          Mostrado pra quem escolher um ingresso — a chave Pix pra pagar e o WhatsApp pra mandar o
          comprovante. A aprovação continua manual, depois de você conferir.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="chavePix">Chave Pix</Label>
            <Input id="chavePix" name="chavePix" maxLength={140} defaultValue={eventoExistente?.chavePix} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="whatsappConfirmacao">WhatsApp pra confirmação</Label>
            <Input
              id="whatsappConfirmacao"
              name="whatsappConfirmacao"
              maxLength={20}
              placeholder="31999999999"
              defaultValue={eventoExistente?.whatsappConfirmacao}
            />
          </div>
        </div>
      </div>
      )}

      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Tipos de ingresso</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTipos((atual) => [...atual, { ...TIPO_VAZIO }])}
          >
            <Plus className="size-3.5" aria-hidden />
            Adicionar
          </Button>
        </div>

        {tipos.map((t, i) => (
          <div key={t.id ?? `novo-${i}`} className="space-y-2 rounded-lg border border-border/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`tipo-nome-${i}`}>Ingresso {i + 1}</Label>
              {tipos.length > 1 && (
                <button
                  type="button"
                  onClick={() => removerTipo(i)}
                  className="text-muted-foreground transition-colors hover:text-destructive"
                  aria-label="Remover esse tipo de ingresso"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              )}
            </div>
            <Input
              id={`tipo-nome-${i}`}
              placeholder="Nome do ingresso"
              maxLength={60}
              required
              value={t.nome}
              onChange={(e) => alterarTipo(i, "nome", e.target.value)}
            />
            <Textarea
              placeholder="O que inclui (opcional)"
              maxLength={300}
              rows={2}
              value={t.descricao}
              onChange={(e) => alterarTipo(i, "descricao", e.target.value)}
            />
            <div className="flex gap-3">
              {/* No evento gratuito o campo some: não há preço a definir, e
                  um "0" cinza em cada ingresso só pede pra alguém digitar
                  por cima. Dentro de evento pago ele aceita zero — é assim
                  que se faz cortesia no meio de ingressos cobrados. */}
              {!eventoGratuito && (
              <div className="max-w-[160px] space-y-1">
                <Label htmlFor={`tipo-preco-${i}`} className="text-xs text-muted-foreground">
                  Preço (R$)
                </Label>
                <Input
                  id={`tipo-preco-${i}`}
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  placeholder="0 = cortesia"
                  // `?? ""` e não `|| ""`: com `||`, digitar 0 caía no vazio
                  // e o campo se recusava a mostrar um ingresso de cortesia.
                  value={t.precoReais ?? ""}
                  onChange={(e) => alterarTipo(i, "precoReais", Number(e.target.value))}
                />
              </div>
              )}
              <div className="max-w-[200px] space-y-1">
                <Label htmlFor={`tipo-limite-${i}`} className="text-xs text-muted-foreground">
                  Mesas inclusas (opcional)
                </Label>
                <Input
                  id={`tipo-limite-${i}`}
                  type="number"
                  min={1}
                  placeholder="Sem limite"
                  value={t.limiteMesas ?? ""}
                  onChange={(e) => alterarTipo(i, "limiteMesas", e.target.value ? Number(e.target.value) : null)}
                />
              </div>
              <div className="max-w-[200px] space-y-1">
                <Label htmlFor={`tipo-quantidade-${i}`} className="text-xs text-muted-foreground">
                  Quantidade disponível (opcional)
                </Label>
                <Input
                  id={`tipo-quantidade-${i}`}
                  type="number"
                  min={1}
                  placeholder="Sem limite"
                  value={t.quantidadeMaxima ?? ""}
                  onChange={(e) =>
                    alterarTipo(i, "quantidadeMaxima", e.target.value ? Number(e.target.value) : null)
                  }
                />
              </div>
            </div>
          </div>
        ))}
      </div>
      </SecaoForm>


      <SecaoForm titulo="Conteúdo da página" descricao="Galeria, apoiadores, programação e mestres confirmados.">
      <div className="space-y-3 rounded-xl border border-border p-4">
        <p className="text-sm font-medium">Galeria de fotos</p>
        <p className="text-xs text-muted-foreground">Fotos extras pra mostrar o clima do evento.</p>
        <div className="flex flex-wrap gap-3">
          {imagens.map((url, i) => (
            <BannerUpload
              key={i}
              value={url}
              hideHint
              previewClassName="aspect-square w-28"
              onChange={(nova) =>
                setImagens((atual) => (nova ? atual.map((u, idx) => (idx === i ? nova : u)) : atual.filter((_, idx) => idx !== i)))
              }
              bucket="event-banners"
            />
          ))}
          <BannerUpload
            value={null}
            hideHint
            previewClassName="aspect-square w-28"
            onChange={(nova) => nova && setImagens((atual) => [...atual, nova])}
            bucket="event-banners"
          />
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Apoiadores</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setApoiadores((atual) => [...atual, { ...APOIADOR_VAZIO }])}
          >
            <Plus className="size-3.5" aria-hidden />
            Adicionar
          </Button>
        </div>

        {apoiadores.map((a, i) => (
          <div key={i} className="flex items-start gap-3 rounded-lg border border-border/60 p-3">
            <BannerUpload
              value={a.logoUrl || null}
              hideHint
              previewClassName="aspect-square w-16"
              onChange={(nova) => alterarApoiador(i, "logoUrl", nova ?? "")}
              bucket="event-banners"
            />
            <div className="flex-1 space-y-2">
              <Input
                placeholder="Nome do apoiador"
                maxLength={80}
                value={a.nome}
                onChange={(e) => alterarApoiador(i, "nome", e.target.value)}
              />
              <Input
                placeholder="Link (opcional)"
                maxLength={300}
                value={a.link}
                onChange={(e) => alterarApoiador(i, "link", e.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={() => setApoiadores((atual) => atual.filter((_, idx) => idx !== i))}
              className="text-muted-foreground transition-colors hover:text-destructive"
              aria-label="Remover apoiador"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Programação / atrações</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAtracoes((atual) => [...atual, { ...ATRACAO_VAZIA }])}
          >
            <Plus className="size-3.5" aria-hidden />
            Adicionar
          </Button>
        </div>

        {atracoes.map((a, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-border/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-1 gap-2">
                <Input
                  placeholder="Horário (ex.: 14h)"
                  maxLength={40}
                  className="max-w-[140px]"
                  value={a.horario}
                  onChange={(e) => alterarAtracao(i, "horario", e.target.value)}
                />
                <Input
                  placeholder="Título da atração"
                  maxLength={120}
                  value={a.titulo}
                  onChange={(e) => alterarAtracao(i, "titulo", e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => setAtracoes((atual) => atual.filter((_, idx) => idx !== i))}
                className="text-muted-foreground transition-colors hover:text-destructive"
                aria-label="Remover atração"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
            <Textarea
              placeholder="Descrição (opcional)"
              maxLength={300}
              rows={2}
              value={a.descricao}
              onChange={(e) => alterarAtracao(i, "descricao", e.target.value)}
            />
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-xl border border-border p-4">
        <p className="text-sm font-medium">Mestres confirmados</p>
        <p className="text-xs text-muted-foreground">Busca por nome ou usuário entre quem já tem conta no site.</p>
        <MestrePicker selecionados={mestres} onChange={setMestres} />
      </div>
      </SecaoForm>


      <SecaoForm titulo="Publicação" descricao="Se o evento vai ao ar agora ou fica como rascunho.">
      {!editando && (
        <div className="flex items-center gap-2">
          <Checkbox
            id="publicarAgora"
            checked={publicarAgora}
            onCheckedChange={(v) => setPublicarAgora(v === true)}
          />
          <Label htmlFor="publicarAgora" className="font-normal">
            Publicar agora (senão fica como rascunho)
          </Label>
        </div>
      )}
      </SecaoForm>


      <BarraSalvar
        pendente={pending}
        erro={erro}
        sujo={sujo}
        rotulo={editando ? "Salvar alterações" : "Criar evento"}
        rotuloPendente={editando ? "Salvando..." : "Criando..."}
      />
    </form>
  );
}
