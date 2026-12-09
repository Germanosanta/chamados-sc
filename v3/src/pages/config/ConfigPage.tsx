import { useState } from 'react';
import { toast } from 'sonner';
import { Bell, Info, Moon, Sun, Download, Tags } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useThemeStore } from '@/store/theme';
import { useSessionStore } from '@/store/session';
import { useChamados } from '@/hooks/useChamados';
import { useCategoriasChamado, useSalvarCategoriasChamado } from '@/hooks/useCategoriasChamado';
import { useCadastroEquipamentos } from '@/hooks/useEquipamentos';
import { audit } from '@/services/firebase/audit';
import { downloadCSV } from '@/utils/csv';
import { motivoErro } from '@/utils/erros';

/** Categorias que aparecem no formulário de Novo Chamado. Remover uma
 * não altera chamados já abertos com ela. */
function CategoriasChamadoCard() {
  const usuario = useSessionStore((s) => s.usuario);
  const podeConfigurar = useSessionStore((s) => s.temPermissao('p_config'));
  const { categorias, carregando } = useCategoriasChamado();
  const salvar = useSalvarCategoriasChamado();
  const [nova, setNova] = useState('');
  const [salvando, setSalvando] = useState(false);
  const novaLimpa = nova.trim();
  const repetida = categorias.some((c) => c.toLowerCase() === novaLimpa.toLowerCase());

  async function gravar(lista: string[], detalhe: string, sucesso: string) {
    setSalvando(true);
    try {
      await salvar(lista);
      toast(sucesso);
      try {
        await audit('config', detalhe, usuario);
      } catch {
        // a lista já foi salva; falha só no registro de auditoria não desfaz nada.
      }
      return true;
    } catch (erro) {
      toast.error(`Não foi possível salvar. Detalhe: ${motivoErro(erro)}`);
      return false;
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card className="sm:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Tags className="h-4 w-4" /> Categorias de chamado</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="flex flex-wrap gap-1.5">
          {categorias.map((c) => (
            <li key={c} className="flex items-center gap-1 rounded-sm border border-border bg-surface py-1 pl-2.5 pr-1 text-sm">
              {c}
              {podeConfigurar && categorias.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-1.5 text-xs"
                  aria-label={`Remover categoria ${c}`}
                  disabled={salvando || carregando}
                  onClick={() => gravar(categorias.filter((x) => x !== c), `Categoria de chamado removida: ${c}`, 'Categoria removida.')}
                >
                  ✕
                </Button>
              )}
            </li>
          ))}
        </ul>
        {podeConfigurar && (
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!novaLimpa || repetida) return;
              if (await gravar([...categorias, novaLimpa], `Categoria de chamado adicionada: ${novaLimpa}`, 'Categoria adicionada.')) setNova('');
            }}
          >
            <Input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nova categoria" aria-label="Nova categoria" maxLength={60} />
            <Button type="submit" disabled={salvando || carregando || !novaLimpa || repetida}>Adicionar</Button>
          </form>
        )}
        <p className="text-xs text-subtle">Aparecem no formulário de Novo Chamado. Remover uma categoria não altera chamados já abertos com ela.</p>
      </CardContent>
    </Card>
  );
}

/**
 * Configurações — portado de renderConfig() (config/index.js), adaptado
 * à arquitetura da V3 (sem cache local separado pra sincronizar/limpar,
 * já que a V3 lê o Firestore em tempo real direto — ver Pendências no
 * relatório: fila de sync offline com paridade total ainda não portada).
 */
export function ConfigPage() {
  const { theme, toggle } = useThemeStore();
  const { data: chamados, carregando: carregandoChamados } = useChamados();
  const { data: equipamentos, carregando: carregandoEquip } = useCadastroEquipamentos();

  async function ativarNotificacoes() {
    if (!('Notification' in window)) {
      toast.error('Este navegador não suporta notificações.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') toast('Notificações ativadas!');
    else toast('Permissão de notificação não concedida.');
  }

  function exportarChamadosCSV() {
    downloadCSV('chamados_santa_colomba.csv', [
      ['Número', 'Título', 'Cultura', 'Responsável', 'Data', 'Status', 'Sistema'],
      ...chamados.map((c) => [c.num, c.titulo, c.cultura, c.resp, c.data, c.status, c.bucket]),
    ]);
  }

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">{theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />} Aparência</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Tema {theme === 'dark' ? 'escuro' : 'claro'}</span>
          <Switch checked={theme === 'dark'} onCheckedChange={toggle} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sistema</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
          <div className="flex justify-between"><span>Chamados</span><span className="font-mono-num font-semibold text-foreground">{carregandoChamados ? '—' : chamados.length}</span></div>
          <div className="flex justify-between"><span>Equipamentos cadastrados</span><span className="font-mono-num font-semibold text-foreground">{carregandoEquip ? '—' : equipamentos.length}</span></div>
          <div className="flex justify-between"><span>Armazenamento</span><span className="font-semibold text-foreground">Firestore (tempo real)</span></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4" /> Notificações Push</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            Permissão atual: <b className="text-foreground">{'Notification' in window ? Notification.permission : 'indisponível'}</b>
          </p>
          <Button size="sm" variant="ghost" onClick={ativarNotificacoes} className="self-start">Ativar notificações</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Download className="h-4 w-4" /> Dados</CardTitle>
        </CardHeader>
        <CardContent>
          <Button size="sm" variant="ghost" onClick={exportarChamadosCSV}>Exportar chamados (CSV)</Button>
        </CardContent>
      </Card>

      <CategoriasChamadoCard />

      <Card className="sm:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Info className="h-4 w-4" /> Sobre</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Central de Chamados Enterprise V3 · Santa Colomba Agropecuária · React 19 + TypeScript + Firebase
        </CardContent>
      </Card>
    </div>
  );
}
