# FPro formulas

Every formula used in FPro, with the method name and what each variable means. Code is in `src/calc` (and `src/sim` for the simulator). "Standard formula" means a textbook method; regulatory values come from `src/data/rules.json` and `src/data/standards.json`.

## A. Land and plots

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 1 Land Unit Converter | Unit conversion through sq ft | `sqft = value x factor`; marla = M sq ft, kanal = 20 M, acre = 43,560, sq yd = 9, sq m = 1/0.09290304, ha = 10,000 sq m | M = marla size setting (225 / 250 / 272.25) |
| 2 Plot Area | Rectangle | `A = L x W`, `P = 2(L + W)` | L length, W width |
| 2 Plot Area | Heron's formula (4 sides + diagonal) | `A_tri = sqrt(s(s-a)(s-b)(s-c))`, `s = (a+b+c)/2`; `A = tri(AB,BC,AC) + tri(CD,DA,AC)` | a, b, c sides; AC diagonal |
| 2 Plot Area | Shoelace (surveyor's) formula | `A = abs(Σ (x_i y_i+1 - x_i+1 y_i)) / 2` | x, y corner coordinates in order |
| 3 Building Envelope | Rule lookup + floor areas | `ground floor max = plot area x coverage %`; `total floor max = plot area x FAR`; skyscraper `FAR = 0.04 x height(ft)` (BZR 3.1.1) | coverage, FAR, height from rules.json |
| 4 Scheme Land Use | Percentage breakdown | `share % = area_i / total x 100`; saleable = residential + commercial; pass if `min ≤ share ≤ max` | min/max from standards.json |
| 5 Plot Schedule | Area totals | `area = size x count`; `share = area / Σarea`; `saleable % = Σarea / scheme area` | size in marla |

## B. Population and housing

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 6 Population | Arithmetic | `P_t = P_n + k t`, `k = (P_n - P_1)/(t_n - t_1)` | P population, t years after last census |
| 6 Population | Geometric | `P_t = P_n (1+r)^t`, `r = (P_n/P_1)^(1/n) - 1` | n years between first and last census |
| 6 Population | Exponential | `P_t = P_n e^(r t)`, `r = ln(P_n/P_1)/n` | |
| 6 Population | Logistic (3 equally spaced censuses) | `K = (2P0P1P2 - P1²(P0+P2))/(P0P2 - P1²)`; `P(t) = K/(1 + m e^(-b(t-t0)))`, `m = (K-P0)/P0`, `b = (1/Δ) ln(P1(K-P0)/(P0(K-P1)))` | K saturation, Δ census interval |
| 7 Housing Demand | Household method | `HH = pop / hh size`; `stock = HH / (1 - vacancy)`; `new = stock - existing`; `land = new / density` | density DU/acre |
| 8 Density & Yield | Density ratios, FAR yield | `gross = pop / gross area`; `net = pop / net residential area`; `apartments = floor(plot x FAR x efficiency / unit size)` | |
| 9 Affordability | Annuity present value | `PMT = income x share`; `loan = PMT (1 - (1+r)^-n)/r`, r = annual/12, n = months; `price = loan + savings` | |

## C. Services and infrastructure

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 10 Facilities | Population threshold | `facilities = ceil(pop / pop per facility)`; `land = facilities x site area`; `beds = pop/1000 x beds per 1000`; `graveyard = pop/1000 x 0.595 acre` | standards from NRM 1986 |
| 11 Infrastructure | Per-capita demand | `water m³/d = pop x gpcd x 3.7854 / 1000`; `max day = avg x 1.5`; `peak hour = max day x 2.0`; `sewage = water x share`; `waste t/d = pop x kg/p/d / 1000` | gpcd = US gallons/person/day (NRM) |
| 12 Stormwater | Rational method | `Q = C i A / 360` (m³/s, i mm/h, A ha); `C_w = Σ C_i A_i / Σ A_i`; `storage = (Q_after - Q_before) x duration` | C runoff coefficient, i intensity, A area |
| 13 Rainwater | Roof yield | `litres = roof m² x rainfall mm x C`; `tank = min(yield, daily use x dry days)` | |
| 14 Sewer & Drain | Manning's equation | `V = (1/n) R^(2/3) S^(1/2)`; `Q = V A`; `R = A/P`; circle part-full `θ = 2 acos(1 - 2y/D)`, `A = D²(θ - sin θ)/8`, `P = Dθ/2`; rectangle `A = b y`, `P = b + 2y` | n roughness, S slope, D diameter, y depth, b width |
| 15 Septic & Soak Pit | Detention + sludge; infiltration | `V = users x q x t_d + users x sludge x years`; `W = sqrt(V/(depth x ratio))`, `L = ratio x W`; `soak area = daily flow / rate`; `depth = area / (π D)` | |

## D. Transportation

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 16 Signal Timing | Webster (1958) | `y = q/s`, `Y = Σy`; `C0 = (1.5L + 5)/(1 - Y)`; `g_i = (y_i/Y)(C - L)`; `x = q/(s g/C)`; `d = C(1-λ)²/(2(1-λx)) + x²/(2q(1-x)) - 0.65 (C/q²)^(1/3) x^(2+5λ)` | L total lost time, λ = g/C, q in veh/s for delay |
| 17 Road Capacity | PCU and v/c | `PCU/h = Σ count x PCU`; `capacity = lanes x lane capacity`; `v/c = PCU/h / capacity`; LOS from v/c limits | PCU from NRM Table 7.13 |
| 18 Traffic Counts | Peak hour factor | `PHV = max Σ of 4 consecutive 15-min counts`; `PHF = PHV/(4 x peak 15-min)`; split = A/(A+B) | |
| 19 Trip Generation | Trip rate | `trips = Σ size x rate`; `peak = trips x peak %`; `by mode = trips x share` | rates entered by user |
| 20 Geometric Design | Sight distance and curves | `SSD = 0.278 V t + V²/(254 (f + G))`; `R_min = V²/(127 (e + f))`; `e = V²/(127 R) - f` | V km/h, t reaction s, f friction, G grade, e superelevation |
| 21 Parking | Norm method | `spaces = area / sq ft per space` (or rooms / rooms per space); round up; motorcycle area = 16% of car parking area | norms from BZR 3.11 |
| 22 Simulator | Intelligent Driver Model (Treiber et al. 2000) | `a = a_max[1 - (v/v0)^4 - (s*/s)^2]`, `s* = s0 + vT + vΔv/(2 sqrt(a_max b))`; Poisson arrivals `h = -ln(1-U)/λ`; delay = travel time - free-flow time | v speed, v0 desired speed, s gap, T time headway, s0 jam gap, b comfortable braking |

## E. Engineering and construction

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 23 Materials | Area ratios | `qty = covered area x ratio x (1 + wastage)` | ratios are typical values |
| 24 Construction Cost | Unit rates | `cost = area x (grey + finishing) + length x rate (roads, services)`; `total = base x (1 + contingency + fees)` | |
| 25 Cut & Fill | Grid (borrow-pit) method | `h = existing - target`; uniform cell `V = A Σh/4`; mixed cell `Cut = A(Σh+)²/(4Σ|h|)`, `Fill = A(Σh-)²/(4Σ|h|)` | A cell area |
| 26 Engineering Units | Conversion through SI | `result = value x factor(from) / factor(to)` | g = 9.80665; US gal 3.785411784 L |

## F. Finance and project

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 27 Feasibility | Discounted cash flow | `r_m = (1 + r_a)^(1/12) - 1`; `NPV = Σ CF_t/(1+r_m)^t`; IRR: NPV(r) = 0 by bisection, annual = (1+IRR_m)^12 - 1; payback: cumulative CF turns positive; break-even price factor: NPV = 0 | CF monthly net cash flow |
| 28 Instalments | Equal instalments / EMI | `instalment = (price - down - balloon)/count`; `EMI = P r (1+r)^n/((1+r)^n - 1)` | r monthly rate, n months |
| 29 Timeline | Calendar scheduling | `end = start + duration - 1` | |

## G. Research and site tools

| Tool | Method | Formula | Variables |
|---|---|---|---|
| 30 Sample Size | Yamane (1967) | `n = N / (1 + N e²)` | N population, e margin of error |
| 30 Sample Size | Cochran (1977) + FPC | `n0 = z² p(1-p)/e²`; `n = n0/(1 + (n0-1)/N)` | z from confidence, p proportion |
| 31 Site Selection | AHP (Saaty 1980) | weights = principal eigenvector; `λmax = mean((Aw)_i/w_i)`; `CI = (λmax - n)/(n-1)`; `CR = CI/RI`; `score = Σ w_j s_j` | RI = 0, 0, 0.58, 0.90, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49 for n = 1..10 |
| 32 Ask FPro | Keyword parsing | plot size from "n marla / n kanal", road from "n ft road"; score = topic + words + range fit | no AI |

## Tested known answers (`npm test`)

- 1 kanal = 4,500 sq ft at 225 sq ft per marla
- Webster: L = 10 s, Y = 0.6 → C0 = 50 s; two-phase example Y = 0.8194 → C0 = 110.8 s
- Manning: D = 1 m, n = 0.013, S = 0.001 full → Q = 0.758 m³/s, V = 0.965 m/s
- NPV of (-1000, 500, 500, 500) at 10% = 243.43; IRR = 23.38%
- Yamane N = 10,000, e = 0.05 → 385
- Rational: C = 0.5, i = 50 mm/h, A = 10 ha → 0.694 m³/s
- AHP 3x3 classic example → weights 0.637 / 0.258 / 0.105, CR ≈ 0.033
- Logistic 40k / 60k / 75k at 10-year spacing → K = 90,000

## G. Tools added from the PlanKit catalogue

Each tool page also shows its own formula, method and sources. Code: `src/calc/geo.ts`, `src/calc/solar.ts`, `src/calc/stats2.ts`, `src/sim/models.ts`, and the tool folders.

| Tool | Method | Formula |
|---|---|---|
| CAD/GIS Converter, Site Data Pack | Spherical polygon area; haversine | `A = abs(Σ (λ2 - λ1)(2 + sin φ1 + sin φ2)) R² / 2`, R = 6,378,137 m; `d = 2R asin √(sin²(Δφ/2) + cos φ1 cos φ2 sin²(Δλ/2))` |
| Coordinates & UTM | Transverse Mercator (Snyder 1987) | k0 = 0.9996, false easting 500,000 m, zone = floor((lon + 180)/6) + 1 |
| Scheme Plan Area Statement | Shoelace by DXF layer | `A = abs(Σ(x_i y_i+1 - x_i+1 y_i)) / 2` |
| Parcel Checker | Edge topology; bounding box | landlocked if no edge is used by only one parcel; narrow if short/long < 0.2 |
| Sun & Shadow | NOAA / Meeus solar position | altitude = 90 - acos(sin φ sin δ + cos φ cos δ cos H); shadow = h / tan(altitude) |
| Rooftop Solar | Yield arithmetic | kWp = usable roof / area per kWp; kWh = kWp x specific yield; row gap = panel height / tan(winter noon altitude) |
| Massing, House Layout | Envelope stacking | floors = min(storeys, height / floor height, FAR x plot / footprint) |
| Street Section | Width sum | Σ element widths = ROW |
| Plot Subdivision | Grid layout | plots/row = floor((W - 2p)/w); blocks = floor((D - 2p + r)/(r + 2d)) |
| Parking Layout | 90° modules (BZR 5.7.3) | stalls/row = floor(L / 8); module = 2 x 16 + aisle |
| View Corridor | Similar triangles | h_allowed(d) = e + (T - e) d / D |
| Regeneration, Hazard, Walkability, Adaptive Reuse, Scenario Compare | Weighted composite index | n = (x - min)/(max - min) (or fixed 1-5 scale), flipped if low is better; score = 100 Σ w n / Σ w |
| Air Quality | US EPA AQI | I = (I_hi - I_lo)/(C_hi - C_lo) (C - C_lo) + I_lo; AQI = max |
| Heat & Green | NDVI; Landsat 8 LST | NDVI = (NIR - R)/(NIR + R); BT = K2 / ln(K1/L + 1); LST = BT / (1 + (λ BT/ρ) ln ε) |
| Seismic | Equivalent lateral force (UBC 97 / BCP 2007) | T = Ct hn^0.75; V = Cv I W/(R T), ≤ 2.5 Ca I W/R, ≥ 0.11 Ca I W |
| Rain return periods | Gumbel EV1 | x_T = mean + K_T s; K_T = -(√6/π)(0.5772 + ln ln(T/(T-1))) |
| Climate trend | OLS; Mann-Kendall | y = a + b x; S = Σ sign(y_j - y_i), Z = (S ∓ 1)/√(n(n-1)(2n+5)/18) |
| Survey Analyzer | RII; Cronbach's alpha | RII = Σ score / (A N); α = k/(k-1)(1 - Σ var_i / var_total) |
| Road Safety | EPDO; crash rate | EPDO = w_f F + w_i I + PDO; rate = crashes x 10⁶ / (years x 365 x AADT) |
| Pedestrian crossing | PV² | PV² = P V² vs warrant |
| Water network | Hazen-Williams | h_f = 10.67 L Q^1.852 / (C^1.852 D^4.87) |
| Flood inundation | Connected bathtub | depth = WL - z for cells connected to the lowest cell below WL |
| Emergency coverage | Reach and hexagon tiling | r = v (t - turnout) / detour; stations = area / (3√3/2 r²) |
| Transit coverage | Stop catchments; capacity | capacity = 60 / headway x vehicle capacity |
| Evacuation & Shelter | Hydraulic exit model | t = N / (f W) + L / v |
| SDZ Area | Geometric growth; area-density | r = (P1/P0)^(1/Δt) - 1; land = (P_h - P1) / density |
| Conversion fee | Library % of valuation | fee = area x valuation rate x % (LDA LUR 2014/2020, PLG LUR 2020) |
| Corridor simulator | Nagel-Schreckenberg CA | accelerate, keep gap, random slow (p), move; 7.5 m cells, 1 s |
| Road network | User equilibrium (MSA), BPR | t = t0 (1 + 0.15 (v/c)^4); flow ← flow + (aux - flow)/k |
| Crowd simulator | Floor-field CA | step to the free neighbour with the lowest BFS distance to an exit |
| Urban growth | Constrained CA | P = rate (built neighbours/8)^c (1 + road pull if a road is within 2 cells) |

## Plot drawing (four sides + one diagonal)

Standard formula: law of cosines. Corners B and D are placed from their distances to A and C along diagonal AC, only to draw the plot. The area still comes from Heron's formula. Code: `quadCorners` in `src/calc/plot.ts`.

## Land cover and terrain (LULC Generator, Map Data Extractor)

| Item | Method | Formula | Variables |
|---|---|---|---|
| NDVI | Rouse 1974 | `(B08 - B04) / (B08 + B04)` | near infrared, red |
| NDBI | Zha 2003 | `(B11 - B08) / (B11 + B08)` | short-wave infrared, near infrared |
| MNDWI | Xu 2006 | `(B03 - B11) / (B03 + B11)` | green, short-wave infrared |
| Land cover | Random forest, Breiman 2001 | majority vote of 30 trees | 6 bands, 3 indices and neighbourhood means |
| Kappa | Cohen 1960 | `(po - pe) / (1 - pe)` | observed and chance agreement |
| Slope | Horn 1981 | `atan(sqrt((dz/dx)^2 + (dz/dy)^2))` | 3 x 3 window of heights |


## FPro GIS and Crop and Drought

| Item | Method | Formula or rule |
|---|---|---|
| Vegetation condition | VCI, Kogan 1995 | `100 (NDVI - min) / (max - min)` for the same month over the record |
| Temperature condition | TCI, Kogan 1995 | `100 (max - LST) / (max - min)` for the same month over the record |
| Vegetation health | VHI, Kogan 1995 | `0.5 VCI + 0.5 TCI` |
| Rain compared with normal | SPI, McKee 1993 | Gamma distribution fitted to the record, then turned into a normal score |
| Water use of a crop | FAO-56 Penman-Monteith | `ETc = Kc ET0` |
| Field and raster calculator | Arithmetic you enter | `+ - * / ^` and simple functions, read by a small parser |
| Fill between points | Inverse distance weighting, Shepard 1968 | `z = Σ(z_i / d_i^p) / Σ(1 / d_i^p)` |
| Density | Kernel density, Silverman 1986 | Quartic kernel within the radius |
| Slope, direction, hill shade | Horn 1981 | 3 x 3 window of heights |
| Streams, drained area, catchment | D8, O'Callaghan and Mark 1984 | Each cell drains to its steepest lower neighbour |
| What can be seen | Line of sight | A cell is seen if no cell on the way rises above the line |
| Route and reach | Dijkstra 1959 | Shortest length along the lines |
| Travel time | Dijkstra 1959 | Smallest sum of `length / speed` along the roads, with one-way streets. No traffic or signals |
| Hot and cold spots | Getis-Ord Gi*, Ord and Getis 1995; Moran's I, 1950 | z score of the sum of values within the radius |
| Fill between points, with error | Ordinary kriging, Cressie 1985 | Weights from a fitted spherical variogram, using the 12 closest points |
| Groups of places | K-means, Lloyd 1982 | Every place joins its nearest middle, best of 8 starts |
| Natural breaks | Jenks 1967 | Classes with the smallest squared distance to their mean |
| Nearest place areas | Voronoi 1908 | Every spot belongs to its nearest point |

## Satellite Monitor

| Result | Method | Formula |
|---|---|---|
| NDVI, EVI, NDWI, NDBI | Rouse 1974, Huete 2002, McFeeters 1996, Zha 2003 | Band ratios of the clear cells of each image, then the median or mean of the images |
| Radar backscatter | Sentinel-1 product specification | `10 log10(DN² / A²)`, with A from the calibration table. Means are taken as power, not as dB |
| Radar position | Bilinear placing between the control points of the image | Line and pixel found with Newton steps |
| Change | Difference | Later period minus earlier period, cell by cell |
| Link with heat | Pearson correlation | Monthly values of each cell, at least 6 months |
| People per hectare | Sum | People of the 30 m cells inside a cell, divided by its area |

## Tender documents

Total marks and payments are sums that should be 100. Days to respond is the last date to submit minus the date of issue. Person-months are the sum over all experts.

## FPro CAD

Area is the shoelace formula plus `r² (θ - sin θ) / 2` for each arc. Arcs are kept as `tan(angle / 4)`, as in DXF.

## Scheme Planner (private)


The plan comes from the layout generator of the FYP project. Area is the shoelace formula in feet. 1 kanal is 20 marla of 225 sq ft. Scheme limits come from the library (see `docs/how-it-works.md`).
