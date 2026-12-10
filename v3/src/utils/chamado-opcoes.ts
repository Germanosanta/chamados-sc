import type { Cultura, Prioridade } from '@/types/chamado';

/** Opções dos formulários de chamado (Novo Chamado e Editar chamado). */
export const PRIORIDADES: { key: Prioridade; label: string; cls: string }[] = [
  { key: 'Baixa', label: '🟢 Baixa', cls: 'border-success text-success' },
  { key: 'Média', label: '🟡 Média', cls: 'border-warning text-warning' },
  { key: 'Alta', label: '🔴 Alta', cls: 'border-destructive text-destructive' },
  { key: 'Urgente', label: '⚡ Urgente', cls: 'border-purple text-purple' },
];

export const BUCKETS = [
  { key: 'Solinftec KRT', icon: '🛰️', label: 'Solinftec KRT', sub: 'Karitel' },
  { key: 'Solinftec RDM', icon: '🛰️', label: 'Solinftec RDM', sub: 'Rio do Meio' },
  { key: 'Rádio', icon: '📻', label: 'Rádio', sub: 'Comunicação' },
  { key: 'John Deere', icon: '🚜', label: 'John Deere', sub: 'Suporte JD' },
];

export const CULTURAS: Exclude<Cultura, ''>[] = ['Grãos e Fibras', 'Tabaco', 'Cacau', 'Geral'];
