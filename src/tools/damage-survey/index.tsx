import { makeRegister } from '../../components/makeRegister';

const GRADES = ['G0 no damage', 'G1 negligible', 'G2 moderate', 'G3 substantial', 'G4 very heavy', 'G5 destruction'];
export default makeRegister({
  id: 'damage-survey',
  title: 'Damage survey',
  intro: 'Rapid building damage survey after a flood or earthquake. Grade each building on the EMS-98 damage scale (G0 to G5) and note occupants and urgent needs; the header counts buildings by grade.',
  columns: [
    { key: 'id', label: 'Building ID', width: 90 },
    { key: 'lat', label: 'Latitude', type: 'number', width: 100 },
    { key: 'lon', label: 'Longitude', type: 'number', width: 100 },
    { key: 'use', label: 'Use', type: 'select', options: ['House', 'School', 'Health', 'Shop', 'Mosque', 'Other'] },
    { key: 'structure', label: 'Structure', type: 'select', options: ['Kacha (mud)', 'Semi-pacca', 'Pacca (brick)', 'RCC frame'] },
    { key: 'grade', label: 'Damage grade', type: 'select', options: GRADES },
    { key: 'people', label: 'Occupants', type: 'number', sum: true },
    { key: 'needs', label: 'Urgent needs', type: 'long' },
  ],
  initial: [{ id: 'B-001', lat: '', lon: '', use: 'House', structure: 'Pacca (brick)', grade: GRADES[0], people: '', needs: '' }],
  statusKey: 'grade', goodStatuses: [GRADES[0], GRADES[1]], badStatuses: [GRADES[4], GRADES[5]],
  notes: ['Damage grades follow the European Macroseismic Scale EMS-98 (Grünthal 1998). Standard method.', 'G4 and G5 buildings should not be re-occupied before an engineer inspects them.'],
});
