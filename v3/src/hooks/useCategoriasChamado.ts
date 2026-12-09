import { useCallback, useMemo } from 'react';
import { useFirestoreCollection } from './useFirestoreCollection';
import { setMerge } from '@/services/firebase/firestore';
import type { ConfiguracaoDoc } from '@/types/auditoria';

/** Categorias de chamado que vinham fixas no formulário de Novo Chamado.
 * Valem enquanto ninguém salvar uma lista em Configurações. */
export const CATEGORIAS_PADRAO = [
  'Manutenção Corretiva',
  'Manutenção Preventiva',
  'Instalação',
  'Sinal 4G',
  'Configuração',
  'Conectividade',
  'GPS / Rastreamento',
  'Software',
  'Hardware',
  'Elétrica',
  'Outro',
];

const DOC_ID = 'categoriasChamado';

/** Lista editável em Configurações (doc `configuracoes/categoriasChamado`,
 * campo `lista`). Mesma coleção já assinada pelo Banco de Soluções. */
export function useCategoriasChamado() {
  const { data, carregando } = useFirestoreCollection<ConfiguracaoDoc>('configuracoes');
  const categorias = useMemo(() => {
    const bruta: unknown = data.find((d) => d.id === DOC_ID)?.lista;
    const lista = Array.isArray(bruta) ? bruta.filter((c): c is string => typeof c === 'string' && c.trim() !== '') : [];
    return lista.length ? lista : CATEGORIAS_PADRAO;
  }, [data]);
  return { categorias, carregando };
}

export function useSalvarCategoriasChamado() {
  return useCallback((lista: string[]) => setMerge('configuracoes', DOC_ID, { lista }), []);
}
