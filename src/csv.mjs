// Quoting alone does not stop spreadsheet formula execution.
export function csvCell(value) {
  let text=String(value??'');
  if (/^[\s\u0000-\u001f]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function csvDocument(rows) {return '\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');}
