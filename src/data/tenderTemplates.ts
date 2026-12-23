// Starting text for tender documents, written for FPro. It holds no numbers and no rules: those are always entered by the user.
export interface Template { name: string; goal: string; objectives: string[]; scope: string[]; outputs: string[]; team: string[] }
export const TEMPLATES: Record<string, Template> = {
  master: {
    name: 'Master plan or regional plan', goal: 'A practical, approved plan that guides the growth, land use and infrastructure of the area.',
    objectives: ['Record the present condition of land, people, services and environment.', 'Guide future growth to suitable land and protect farmland, water and heritage.', 'Set out a land use, transport and infrastructure plan for the plan period.', 'Prepare a phased and costed list of priority projects.', 'Give the client the maps, data and regulations needed to carry out the plan.'],
    scope: ['Review earlier plans, studies, laws and commitments.', 'Prepare the base map from satellite images and check it on the ground.', 'Carry out land use, socio-economic, traffic, utility and environmental surveys.', 'Analyse population, housing, economy, transport, services and hazards, and project the needs of the plan period.', 'Prepare and compare alternative growth scenarios.', 'Prepare the draft plan with land use, transport, infrastructure and environment proposals.', 'Consult departments, elected representatives and citizens, and record how their comments were used.', 'Prepare the zoning proposals, an action plan and priority projects.', 'Assist the client until the competent forum has approved the plan.', 'Hand over the GIS database and train the client\'s staff to use it.'],
    outputs: ['Inception report', 'Base map and survey report', 'Analysis and projections report', 'Growth scenarios report', 'Draft plan', 'Final plan, action plan and GIS database'],
    team: ['Team leader (urban and regional planner)', 'Transport planner', 'Infrastructure engineer', 'Environmental specialist', 'Urban economist', 'GIS specialist', 'Social and consultation specialist'],
  },
  scheme: {
    name: 'Housing scheme or area development', goal: 'A scheme that can be approved, built and maintained, with homes that people can afford.',
    objectives: ['Confirm that the site is suitable for the scheme.', 'Prepare a layout that meets the rules of the approving authority.', 'Design the roads, services and public spaces.', 'Show that the scheme is financially workable.'],
    scope: ['Verify the ownership record and the boundary of the site.', 'Carry out topographic, soil and traffic surveys.', 'Prepare concept layouts and compare them.', 'Prepare the final layout plan with the area statement.', 'Design roads, water supply, sewerage, drainage, electricity and street lights.', 'Prepare cost estimates and the financial feasibility.', 'Prepare the submissions for approvals and no objection certificates.', 'Prepare detailed drawings and tender documents.'],
    outputs: ['Inception report', 'Survey report', 'Concept layouts', 'Final layout plan and area statement', 'Detailed design and cost estimate', 'Approval submissions and tender documents'],
    team: ['Team leader (town planner)', 'Architect', 'Civil and infrastructure engineer', 'Electrical engineer', 'Surveyor', 'Financial analyst'],
  },
  feasibility: {
    name: 'Feasibility study', goal: 'A clear answer on whether the project should go ahead, and in what form.',
    objectives: ['Establish the need and demand for the project.', 'Compare sites and options.', 'Test the technical, financial, economic, social and environmental feasibility.', 'Recommend how the project should be financed, built and run.'],
    scope: ['Review existing studies and similar projects.', 'Assess present and future demand.', 'Compare candidate sites and recommend one.', 'Prepare the concept design and preliminary cost estimate.', 'Carry out the financial and economic analysis.', 'Screen the environmental and social effects.', 'Study public, private and joint ways to deliver the project.', 'Prepare the implementation plan and risk register.'],
    outputs: ['Inception report', 'Demand and site report', 'Concept design and cost estimate', 'Draft feasibility report', 'Final feasibility report'],
    team: ['Team leader (project planner)', 'Architect or engineer', 'Financial analyst', 'Economist', 'Environmental specialist'],
  },
  traffic: {
    name: 'Traffic or transport study', goal: 'Safer and smoother movement for people on foot, in public transport and in vehicles.',
    objectives: ['Measure present traffic, public transport and walking conditions.', 'Find the causes of congestion and crashes.', 'Estimate future traffic.', 'Recommend affordable improvements in order of priority.'],
    scope: ['Prepare an inventory of roads, junctions, parking and public transport.', 'Carry out classified counts, turning counts, speed and parking surveys.', 'Collect and map crash records.', 'Analyse road and junction capacity.', 'Forecast traffic for the design years.', 'Prepare and test improvement options.', 'Prepare concept designs and cost estimates for the chosen options.', 'Prepare a phased action plan.'],
    outputs: ['Inception report', 'Survey report', 'Analysis and forecast report', 'Improvement options report', 'Final report and action plan'],
    team: ['Team leader (transport planner)', 'Traffic engineer', 'Road design engineer', 'Survey manager', 'GIS specialist'],
  },
  tourism: {
    name: 'Tourism or heritage plan', goal: 'A protected site that visitors enjoy and that brings income to local people.',
    objectives: ['Record the natural and heritage value of the site.', 'Protect the site before opening more of it to visitors.', 'Plan access, facilities and services for visitors.', 'Bring benefits to the local community.'],
    scope: ['Document the site and the condition of its heritage.', 'Assess present and future visitor numbers and how many the site can carry.', 'Study access from the main cities and routes.', 'Prepare the conservation plan.', 'Prepare the site master plan with visitor facilities and services.', 'Prepare the community engagement plan.', 'Study investment needs and public private partnership.', 'Recommend how the site should be managed.'],
    outputs: ['Inception report', 'Site documentation report', 'Conservation plan', 'Draft site master plan', 'Final master plan and investment plan'],
    team: ['Team leader (planner)', 'Conservation architect', 'Tourism specialist', 'Infrastructure engineer', 'Environmental specialist', 'Community development specialist'],
  },
  gis: {
    name: 'GIS mapping or survey', goal: 'A correct and current map database that the client can use and update.',
    objectives: ['Collect accurate map and attribute data for the area.', 'Build one organised GIS database.', 'Enable the client\'s staff to use and update it.'],
    scope: ['Review existing maps, records and coordinate systems.', 'Agree on the data model and accuracy with the client.', 'Establish ground control points.', 'Map roads, buildings, plots and land use from images.', 'Check the maps and collect attributes in the field.', 'Carry out quality checks and correct the errors.', 'Prepare map sheets and the GIS database.', 'Train the client\'s staff.'],
    outputs: ['Inception report and data model', 'Pilot area', 'Draft GIS database', 'Final GIS database and map sheets', 'Training and user manual'],
    team: ['Team leader (GIS specialist)', 'Remote sensing specialist', 'Survey engineer', 'Database developer', 'Field supervisor'],
  },
};
