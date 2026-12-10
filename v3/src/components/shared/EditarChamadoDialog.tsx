import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Campo } from './FormField';
import { EquipAutocomplete } from './EquipAutocomplete';
import { useEditarChamado, type EdicaoChamado } from '@/hooks/useChamados';
import { useCategoriasChamado } from '@/hooks/useCategoriasChamado';
import { BUCKETS, CULTURAS, PRIORIDADES } from '@/utils/chamado-opcoes';
import { cn } from '@/utils/cn';
import { motivoErro } from '@/utils/erros';
import type { Chamado, Cultura } from '@/types/chamado';
import type { EquipamentoEstatico } from '@/types/equipamento';

const SEM_CULTURA = '__sem__';

function inicial(c: Chamado): EdicaoChamado {
  return {
    categoria: c.categoria || '',
    prior: c.prior || 'Média',
    bucket: c.bucket || '',
    cultura: c.cultura || '',
    solicitante: c.solicitante || '',
    desc: c.desc || '',
    equip: null,
  };
}

/** Botão "Editar chamado" do Centro Operacional: corrige os dados de
 * abertura (equipamento, categoria, prioridade, Fazenda/Sistema, cultura,
 * solicitante e descrição). Status, responsável e encerramento continuam
 * com fluxo próprio. Quem decide exibir o botão (p_editar) é o modal. */
export function EditarChamadoDialog({ chamado }: { chamado: Chamado }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<EdicaoChamado>(() => inicial(chamado));
  const [trocandoEquip, setTrocandoEquip] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { categorias } = useCategoriasChamado();
  const editar = useEditarChamado();

  // Categoria/Fazenda antigas (fora da lista atual) continuam visíveis e selecionáveis.
  const opcoesCategoria = form.categoria && !categorias.includes(form.categoria) ? [form.categoria, ...categorias] : categorias;
  const opcoesBucket = form.bucket && !BUCKETS.some((b) => b.key === form.bucket) ? [{ key: form.bucket, label: form.bucket }, ...BUCKETS] : BUCKETS;

  function abrir() {
    setForm(inicial(chamado));
    setTrocandoEquip(false);
    setOpen(true);
  }

  function set<K extends keyof EdicaoChamado>(campo: K, valor: EdicaoChamado[K]) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function salvar() {
    const erros: string[] = [];
    if (!form.categoria) erros.push('a categoria');
    if (!form.bucket) erros.push('a Fazenda/Sistema');
    if (!form.desc?.trim()) erros.push('a descrição');
    if (erros.length) {
      toast.error(`⚠ Preencha ${erros.join(', ')}.`);
      return;
    }
    setSalvando(true);
    try {
      const mudou = await editar(chamado, { ...form, desc: form.desc?.trim() || '', solicitante: form.solicitante?.trim() || '' });
      toast(mudou ? `✓ Chamado ${chamado.num} atualizado` : 'Nenhuma alteração para salvar.');
      setOpen(false);
    } catch (erro) {
      toast.error(`Não foi possível salvar: ${motivoErro(erro)}.`);
    } finally {
      setSalvando(false);
    }
  }

  const equipAtual = form.equip ? `${form.equip.c} — ${form.equip.d}` : chamado.equipCodigo ? `${chamado.titulo}` : 'Sem equipamento vinculado';

  return (
    <>
      <Button size="sm" variant="ghost" className="w-fit" onClick={abrir}>
        <Pencil className="h-3.5 w-3.5" /> Editar chamado
      </Button>
      <Dialog open={open} onOpenChange={(v) => !salvando && setOpen(v)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar chamado {chamado.num}</DialogTitle>
            <DialogDescription>Status, responsável e encerramento não mudam por aqui. Toda alteração fica registrada na Auditoria.</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Campo label="Equipamento" htmlFor="editar-equip">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium text-foreground">{equipAtual}</span>
                {!trocandoEquip && (
                  <Button size="sm" variant="ghost" onClick={() => setTrocandoEquip(true)}>
                    Trocar
                  </Button>
                )}
              </div>
              {trocandoEquip && (
                <EquipAutocomplete
                  id="editar-equip"
                  onSelect={(e: EquipamentoEstatico) => {
                    set('equip', e);
                    setTrocandoEquip(false);
                  }}
                />
              )}
            </Campo>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Campo label="Categoria *" htmlFor="editar-categoria">
                <Select value={form.categoria || undefined} onValueChange={(v) => set('categoria', v)}>
                  <SelectTrigger id="editar-categoria"><SelectValue placeholder="Selecione a categoria…" /></SelectTrigger>
                  <SelectContent>
                    {opcoesCategoria.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo label="Fazenda / Sistema *" htmlFor="editar-bucket">
                <Select value={form.bucket || undefined} onValueChange={(v) => set('bucket', v)}>
                  <SelectTrigger id="editar-bucket"><SelectValue placeholder="Selecione…" /></SelectTrigger>
                  <SelectContent>
                    {opcoesBucket.map((b) => (
                      <SelectItem key={b.key} value={b.key}>{b.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo label="Cultura" htmlFor="editar-cultura">
                <Select value={form.cultura || SEM_CULTURA} onValueChange={(v) => set('cultura', (v === SEM_CULTURA ? '' : v) as Cultura)}>
                  <SelectTrigger id="editar-cultura"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_CULTURA}>Sem cultura</SelectItem>
                    {CULTURAS.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo label="Solicitante" htmlFor="editar-solicitante">
                <Input id="editar-solicitante" value={form.solicitante || ''} onChange={(e) => set('solicitante', e.target.value)} />
              </Campo>
            </div>

            <Campo label="Prioridade">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label="Prioridade">
                {PRIORIDADES.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={form.prior === p.key}
                    onClick={() => set('prior', p.key)}
                    className={cn('rounded-sm border px-2 py-1.5 text-xs font-semibold', form.prior === p.key ? p.cls : 'border-border text-muted-foreground')}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </Campo>

            <Campo label="Descrição do Problema *" htmlFor="editar-desc">
              <textarea
                id="editar-desc"
                value={form.desc || ''}
                onChange={(e) => set('desc', e.target.value)}
                rows={4}
                className="rounded-sm border border-border bg-muted p-2.5 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </Campo>
          </div>

          <DialogFooter>
            <Button variant="ghost" disabled={salvando} onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={salvando} onClick={salvar}>
              {salvando ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
