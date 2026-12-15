/** Cores de identificação dos funcionários (o banco guarda o id, ex.: 'purple'). */
export const EMPLOYEE_LABEL_COLORS = [
  { id: 'purple', name: 'Roxo', bg: 'bg-purple-600', hex: '#89609e' },
  { id: 'blue', name: 'Azul', bg: 'bg-blue-600', hex: '#0079bf' },
  { id: 'green', name: 'Verde', bg: 'bg-emerald-600', hex: '#61bd4f' },
  { id: 'yellow', name: 'Amarelo', bg: 'bg-amber-500', hex: '#f2d600' },
  { id: 'orange', name: 'Laranja', bg: 'bg-orange-500', hex: '#ff9f1a' },
  { id: 'red', name: 'Vermelho', bg: 'bg-rose-600', hex: '#eb5a46' },
  { id: 'sky', name: 'Ciano', bg: 'bg-sky-500', hex: '#00c2e0' },
  { id: 'pink', name: 'Rosa', bg: 'bg-pink-500', hex: '#ff78cb' },
  { id: 'black', name: 'Escuro', bg: 'bg-slate-800', hex: '#344563' },
] as const;

/** Hex da cor de identificação. Aceita o id ('purple') ou um hex já pronto. */
export const employeeColorHex = (labelColor?: string | null): string => {
  if (labelColor && /^#[0-9a-f]{6}$/i.test(labelColor)) return labelColor;
  return EMPLOYEE_LABEL_COLORS.find((c) => c.id === labelColor)?.hex ?? EMPLOYEE_LABEL_COLORS[0].hex;
};
