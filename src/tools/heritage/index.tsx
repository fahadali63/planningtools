import { makeRegister } from '../../components/makeRegister';

export default makeRegister({
  id: 'heritage',
  title: 'Heritage inventory',
  intro: 'Record heritage buildings and sites during a survey: location, period, type, condition and threats. Export the inventory to Excel for the report or a GIS join.',
  columns: [
    { key: 'id', label: 'ID', width: 70 },
    { key: 'name', label: 'Name', width: 180 },
    { key: 'lat', label: 'Latitude', type: 'number', width: 100 },
    { key: 'lon', label: 'Longitude', type: 'number', width: 100 },
    { key: 'period', label: 'Period', type: 'select', options: ['Mughal', 'Sikh', 'Colonial', 'Post-1947', 'Unknown'] },
    { key: 'type', label: 'Type', type: 'select', options: ['Religious', 'Residential (haveli)', 'Gateway / wall', 'Public building', 'Commercial', 'Other'] },
    { key: 'condition', label: 'Condition', type: 'select', options: ['Good', 'Fair', 'Poor', 'Ruin'] },
    { key: 'protected', label: 'Protected status', type: 'select', options: ['Not known', 'Protected', 'Not protected'] },
    { key: 'threats', label: 'Threats / notes', type: 'long' },
  ],
  initial: [{ id: 'H-01', name: '', lat: '', lon: '', period: 'Unknown', type: 'Other', condition: 'Fair', protected: 'Not known', threats: '' }],
  statusKey: 'condition', goodStatuses: ['Good'], badStatuses: ['Poor', 'Ruin'],
  notes: ['Protected status must come from the official protected monuments and special premises lists for your area; FPro does not hold those lists.'],
});
