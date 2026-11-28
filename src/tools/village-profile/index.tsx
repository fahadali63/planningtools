import { makeRegister } from '../../components/makeRegister';

const r = (section: string, indicator: string, unit = '') => ({ section, indicator, value: '', unit, source: '' });
export default makeRegister({
  id: 'village-profile',
  title: 'Village profile',
  intro: 'A structured village (mauza) profile for rural planning: people, land, services and economy. Fill the values in the field and export to Excel for the report.',
  columns: [
    { key: 'section', label: 'Section', type: 'select', options: ['Identity', 'Population', 'Land', 'Services', 'Infrastructure', 'Economy', 'Hazards'] },
    { key: 'indicator', label: 'Indicator', width: 240 },
    { key: 'value', label: 'Value' },
    { key: 'unit', label: 'Unit', width: 90 },
    { key: 'source', label: 'Source (census, patwari, survey)' },
  ],
  initial: [
    r('Identity', 'Mauza / village name'), r('Identity', 'Hadbast number'), r('Identity', 'Union council / tehsil / district'),
    r('Population', 'Population', 'persons'), r('Population', 'Households', 'HH'), r('Population', 'Average household size', 'persons'),
    r('Land', 'Total mauza area', 'acres'), r('Land', 'Abadi deh area', 'acres'), r('Land', 'Cultivated area', 'acres'), r('Land', 'Main crops'),
    r('Services', 'Primary schools (boys / girls)', 'no.'), r('Services', 'Health facility (BHU / dispensary)', 'no.'), r('Services', 'Distance to nearest RHC', 'km'),
    r('Infrastructure', 'Drinking water source'), r('Infrastructure', 'Households with piped water', '%'), r('Infrastructure', 'Drainage (open / covered / none)'), r('Infrastructure', 'Metalled road access'),
    r('Economy', 'Main occupations'), r('Economy', 'Livestock (cattle / buffalo / goats)', 'heads'),
    r('Hazards', 'Flooding in last 10 years'), r('Hazards', 'Waterlogging / salinity'),
  ],
});
