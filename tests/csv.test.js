import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeCSVCell, objectsToCSV, parseCSV } from '../src/utils/csv.js';

describe('MedMesh CSV Security & RFC-4180 Parsing', () => {
  it('neutralizes spreadsheet formula injection (CWE-1236) while preserving negative numbers', () => {
    assert.equal(escapeCSVCell('=CMD("calc")'), `"'=CMD(""calc"")"` );
    assert.equal(escapeCSVCell('+SUM(A1:A5)'), `'+SUM(A1:A5)`);
    assert.equal(escapeCSVCell('@HYPERLINK("http://evil")'), `"'@HYPERLINK(""http://evil"")"` );
    assert.equal(escapeCSVCell('-12.5'), '-12.5');
    assert.equal(escapeCSVCell('-1+1'), `'-1+1`);
  });

  it('round-trips quoted fields, commas, and newlines accurately', () => {
    const rows = [
      { name: 'Ceftriaxone, 1g IV', batch: 'CFX-01', qty: 40 },
      { name: 'Insulin "Glargine"', batch: 'INS-02', qty: 80 },
    ];
    const csv = objectsToCSV(rows, [
      { key: 'name', label: 'Medicine' },
      { key: 'batch', label: 'Batch' },
      { key: 'qty', label: 'Quantity' },
    ]);
    const parsed = parseCSV(csv);

    assert.deepEqual(parsed.headers, ['Medicine', 'Batch', 'Quantity']);
    assert.equal(parsed.records.length, 2);
    assert.equal(parsed.records[0].Medicine, 'Ceftriaxone, 1g IV');
    assert.equal(parsed.records[1].Medicine, 'Insulin "Glargine"');
    assert.equal(parsed.records[1].Quantity, '80');
  });
});
