import { makeRegister } from '../../components/makeRegister';

const r = (item: string) => ({ item, status: 'Not checked', note: '' });
const LUC = [r('Municipal / MC boundary (both notified versions) matches the map'), r('Outline development plan (ODP) boundary'), r('List-A roads shown with correct ROW'), r('Approved housing schemes shown'), r('Under-process and illegal schemes marked'), r('Notified areas: historic, intercity, government and military land'), r('Kachi abadis marked')];
const SITE = [r('Site boundary matches the revenue (khasra) record'), r('Access road exists and ROW measured'), r('Ownership / title documents seen'), r('No encroachment or disputed parcels'), r('Not in a flood-prone or low-lying area'), r('High-tension lines, gas pipelines or nullahs crossing the site'), r('Existing land use and neighbouring uses noted'), r('Photos taken from each boundary'), r('Utilities nearby: water, sewer, electricity, gas')];

export default makeRegister({
  id: 'site-verification',
  title: 'Verification checklist',
  intro: 'Checklists for verifying a site or vetting a land use classification (LUC) map. The LUC list follows the vetting checklist used on district classification maps; the site list is for student and feasibility site visits.',
  columns: [
    { key: 'item', label: 'Item to verify', width: 320 },
    { key: 'status', label: 'Status', type: 'select', options: ['Not checked', 'Verified', 'Issue found', 'Not applicable'] },
    { key: 'note', label: 'Note / evidence', type: 'long' },
  ],
  initial: SITE,
  presets: { 'Site visit': SITE, 'LUC map vetting': LUC },
  statusKey: 'status', goodStatuses: ['Verified', 'Not applicable'], badStatuses: ['Issue found'],
});
