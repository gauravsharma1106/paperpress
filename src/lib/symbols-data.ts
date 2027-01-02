export interface SymbolEntry {
  char: string;
  name: string;
  category: SymbolCategory;
  /** Keywords describing both how the symbol WORKS and how it LOOKS visually */
  keywords: string;
}

export type SymbolCategory =
  | 'Math'
  | 'Greek'
  | 'Sup / Sub'
  | 'Science'
  | 'Geometry'
  | 'Arrows'
  | 'Fractions'
  | 'Currency & Units'
  | 'Editorial'
  | 'Marks';

export const SYMBOL_CATEGORIES: SymbolCategory[] = [
  'Math',
  'Greek',
  'Sup / Sub',
  'Science',
  'Geometry',
  'Arrows',
  'Fractions',
  'Currency & Units',
  'Editorial',
  'Marks',
];

export const SYMBOL_BANK: SymbolEntry[] = [
  // ---- MATH & ALGEBRA ----
  { char: '±', name: 'Plus-Minus', category: 'Math', keywords: 'plus minus error tolerance stacked cross line above' },
  { char: '∓', name: 'Minus-Plus', category: 'Math', keywords: 'minus plus stacked line above cross opposite' },
  { char: '×', name: 'Multiplication', category: 'Math', keywords: 'multiply times cross product x diagonal' },
  { char: '÷', name: 'Division', category: 'Math', keywords: 'divide overline two dots horizontal line' },
  { char: '≠', name: 'Not Equal', category: 'Math', keywords: 'not equal slash through equals diagonal cross' },
  { char: '≈', name: 'Approximately Equal', category: 'Math', keywords: 'approx almost equal two wavy lines tilde double wave' },
  { char: '≡', name: 'Identical / Congruent', category: 'Math', keywords: 'identical equivalent triple bar three horizontal lines' },
  { char: '≢', name: 'Not Identical', category: 'Math', keywords: 'not identical three lines slash' },
  { char: '≅', name: 'Congruent', category: 'Math', keywords: 'congruent geometry wavy line above equals tilde' },
  { char: '∼', name: 'Similar To', category: 'Math', keywords: 'similar tilde single wavy curve wave' },
  { char: '≃', name: 'Asymptotically Equal', category: 'Math', keywords: 'similar equal wavy line above bar' },
  { char: '∝', name: 'Proportional To', category: 'Math', keywords: 'proportional varies directly infinity open right ribbon loop' },
  { char: '≤', name: 'Less Than or Equal', category: 'Math', keywords: 'less than equal inequality left arrow bar underneath' },
  { char: '≥', name: 'Greater Than or Equal', category: 'Math', keywords: 'greater than equal inequality right arrow bar underneath' },
  { char: '≪', name: 'Much Less Than', category: 'Math', keywords: 'much less than double left angle bracket' },
  { char: '≫', name: 'Much Greater Than', category: 'Math', keywords: 'much greater than double right angle bracket' },
  { char: '≮', name: 'Not Less Than', category: 'Math', keywords: 'not less than slash' },
  { char: '≯', name: 'Not Greater Than', category: 'Math', keywords: 'not greater than slash' },
  { char: '√', name: 'Square Root', category: 'Math', keywords: 'square root radical checkmark hook tick bar' },
  { char: '∛', name: 'Cube Root', category: 'Math', keywords: 'cube root radical 3 three tick' },
  { char: '∜', name: 'Fourth Root', category: 'Math', keywords: 'fourth root radical 4 four tick' },
  { char: '∞', name: 'Infinity', category: 'Math', keywords: 'infinity endless forever sideways eight figure 8 two loops horizontal' },
  { char: '∑', name: 'Summation (Sigma)', category: 'Math', keywords: 'sum summation sigma total zigzag capital e angled' },
  { char: '∏', name: 'Product (Pi)', category: 'Math', keywords: 'product multiply capital pi gate arch two vertical bars top bar' },
  { char: '∫', name: 'Integral', category: 'Math', keywords: 'integral calculus area tall thin s curve snake hook' },
  { char: '∬', name: 'Double Integral', category: 'Math', keywords: 'double integral two tall s curves area' },
  { char: '∭', name: 'Triple Integral', category: 'Math', keywords: 'triple integral three tall s curves volume' },
  { char: '∮', name: 'Contour Integral', category: 'Math', keywords: 'contour closed line integral circle on tall s curve' },
  { char: '∂', name: 'Partial Derivative', category: 'Math', keywords: 'partial derivative curved d backwards 6 curly' },
  { char: '∇', name: 'Nabla / Del', category: 'Math', keywords: 'nabla del gradient upside down triangle inverted' },
  { char: '∴', name: 'Therefore', category: 'Math', keywords: 'therefore hence conclusion three dots triangle pointing up' },
  { char: '∵', name: 'Because', category: 'Math', keywords: 'because since reason three dots upside down triangle pointing down' },
  { char: '∅', name: 'Empty Set', category: 'Math', keywords: 'empty null void set circle slash diagonal line through o' },
  { char: '∈', name: 'Element Of', category: 'Math', keywords: 'element belongs member of curved e c with middle bar' },
  { char: '∉', name: 'Not Element Of', category: 'Math', keywords: 'not element belongs curved e slash' },
  { char: '∋', name: 'Contains as Member', category: 'Math', keywords: 'contains backwards curved e' },
  { char: '⊂', name: 'Subset Of', category: 'Math', keywords: 'subset proper inside sideways u c curve left' },
  { char: '⊃', name: 'Superset Of', category: 'Math', keywords: 'superset contains sideways u opening left' },
  { char: '⊆', name: 'Subset or Equal', category: 'Math', keywords: 'subset equal c curve underline bar' },
  { char: '⊇', name: 'Superset or Equal', category: 'Math', keywords: 'superset equal backwards c underline bar' },
  { char: '⊄', name: 'Not a Subset', category: 'Math', keywords: 'not subset c slash' },
  { char: '∪', name: 'Union', category: 'Math', keywords: 'union or set cup u shape bowl opening up' },
  { char: '∩', name: 'Intersection', category: 'Math', keywords: 'intersection and set cap arch upside down u rainbow' },
  { char: '∀', name: 'For All', category: 'Math', keywords: 'for all universal upside down a inverted a' },
  { char: '∃', name: 'There Exists', category: 'Math', keywords: 'exists existential backwards e reversed e' },
  { char: '∄', name: 'Does Not Exist', category: 'Math', keywords: 'does not exist backwards e slash' },
  { char: '¬', name: 'Logical NOT', category: 'Math', keywords: 'not negation hook corner line down right' },
  { char: '∧', name: 'Logical AND', category: 'Math', keywords: 'and conjunction caret peak upside down v' },
  { char: '∨', name: 'Logical OR', category: 'Math', keywords: 'or disjunction v shape pointing down' },
  { char: '⊕', name: 'XOR / Direct Sum', category: 'Math', keywords: 'xor direct sum circle plus cross inside o' },
  { char: '⊗', name: 'Tensor Product', category: 'Math', keywords: 'tensor cross product circle x inside o' },
  { char: '⊖', name: 'Circled Minus', category: 'Math', keywords: 'minus circle dash horizontal line inside o' },
  { char: '⋅', name: 'Dot Operator', category: 'Math', keywords: 'dot product multiply center dot small point' },
  { char: '∗', name: 'Asterisk Operator', category: 'Math', keywords: 'asterisk convolution star multiply' },
  { char: '∣', name: 'Divides / Pipe', category: 'Math', keywords: 'divides vertical bar pipe such that' },
  { char: '∥', name: 'Parallel', category: 'Math', keywords: 'parallel two vertical lines double bar' },
  { char: '∦', name: 'Not Parallel', category: 'Math', keywords: 'not parallel two vertical lines slash' },
  { char: '⊥', name: 'Perpendicular', category: 'Math', keywords: 'perpendicular orthogonal right angle upside down t' },
  { char: 'ℕ', name: 'Natural Numbers', category: 'Math', keywords: 'natural numbers double struck n set 1 2 3' },
  { char: 'ℤ', name: 'Integers', category: 'Math', keywords: 'integers double struck z set whole numbers' },
  { char: 'ℚ', name: 'Rational Numbers', category: 'Math', keywords: 'rational numbers double struck q fraction set' },
  { char: 'ℝ', name: 'Real Numbers', category: 'Math', keywords: 'real numbers double struck r set' },
  { char: 'ℂ', name: 'Complex Numbers', category: 'Math', keywords: 'complex numbers double struck c imaginary set' },
  { char: '⌊', name: 'Left Floor', category: 'Math', keywords: 'floor left bracket bottom corner l shape' },
  { char: '⌋', name: 'Right Floor', category: 'Math', keywords: 'floor right bracket bottom corner backwards l' },
  { char: '⌈', name: 'Left Ceiling', category: 'Math', keywords: 'ceiling left bracket top corner' },
  { char: '⌉', name: 'Right Ceiling', category: 'Math', keywords: 'ceiling right bracket top corner' },
  { char: '⟨', name: 'Left Angle Bracket', category: 'Math', keywords: 'left angle bracket vector inner product bra' },
  { char: '⟩', name: 'Right Angle Bracket', category: 'Math', keywords: 'right angle bracket vector inner product ket' },
  { char: '′', name: 'Prime', category: 'Math', keywords: 'prime derivative feet minutes single tick slant' },
  { char: '″', name: 'Double Prime', category: 'Math', keywords: 'double prime second derivative inches seconds two ticks' },
  { char: '‴', name: 'Triple Prime', category: 'Math', keywords: 'triple prime three ticks' },
  { char: '∶', name: 'Ratio Colon', category: 'Math', keywords: 'ratio proportion two dots colon' },
  { char: '∷', name: 'Proportion Four Dots', category: 'Math', keywords: 'proportion four dots double colon' },
  { char: '−', name: 'Minus Sign', category: 'Math', keywords: 'minus subtract negative horizontal dash' },

  // ---- GREEK LETTERS ----
  { char: 'α', name: 'Alpha', category: 'Greek', keywords: 'alpha angle fish ribbon loop sideways' },
  { char: 'β', name: 'Beta', category: 'Greek', keywords: 'beta angle tall b with tail loop' },
  { char: 'γ', name: 'Gamma', category: 'Greek', keywords: 'gamma ray decay y shape loop tail bottom' },
  { char: 'δ', name: 'Delta (lowercase)', category: 'Greek', keywords: 'delta small curved loop top tail d' },
  { char: 'ε', name: 'Epsilon', category: 'Greek', keywords: 'epsilon small curved e backwards 3' },
  { char: 'ζ', name: 'Zeta', category: 'Greek', keywords: 'zeta squiggle snake curve top loop' },
  { char: 'η', name: 'Eta', category: 'Greek', keywords: 'eta efficiency n with long right tail' },
  { char: 'θ', name: 'Theta', category: 'Greek', keywords: 'theta angle circle oval horizontal line across middle' },
  { char: 'ι', name: 'Iota', category: 'Greek', keywords: 'iota tiny i curved hook' },
  { char: 'κ', name: 'Kappa', category: 'Greek', keywords: 'kappa constant small k' },
  { char: 'λ', name: 'Lambda', category: 'Greek', keywords: 'lambda wavelength upside down y slanted tent legs' },
  { char: 'μ', name: 'Mu (Micro)', category: 'Greek', keywords: 'mu micro friction prefix u with left downward tail' },
  { char: 'ν', name: 'Nu (Frequency)', category: 'Greek', keywords: 'nu frequency v curved slanted' },
  { char: 'ξ', name: 'Xi', category: 'Greek', keywords: 'xi curly stacked squiggle e' },
  { char: 'ο', name: 'Omicron', category: 'Greek', keywords: 'omicron small circle o' },
  { char: 'π', name: 'Pi', category: 'Greek', keywords: 'pi circle ratio 3.14 table flat top two legs' },
  { char: 'ρ', name: 'Rho (Density)', category: 'Greek', keywords: 'rho density resistivity curved p loop tail' },
  { char: 'σ', name: 'Sigma (lowercase)', category: 'Greek', keywords: 'sigma standard deviation circle with top right tail whistle' },
  { char: 'ς', name: 'Final Sigma', category: 'Greek', keywords: 'final sigma curved s c tail' },
  { char: 'τ', name: 'Tau (Torque)', category: 'Greek', keywords: 'tau torque time constant small t wavy top' },
  { char: 'υ', name: 'Upsilon', category: 'Greek', keywords: 'upsilon small u rounded v' },
  { char: 'φ', name: 'Phi (Angle)', category: 'Greek', keywords: 'phi angle phase golden ratio circle vertical line through' },
  { char: 'χ', name: 'Chi', category: 'Greek', keywords: 'chi square x diagonal curves' },
  { char: 'ψ', name: 'Psi (Wave)', category: 'Greek', keywords: 'psi wavefunction trident pitchfork three prongs' },
  { char: 'ω', name: 'Omega (Angular)', category: 'Greek', keywords: 'omega angular velocity rounded w double bowl' },
  { char: 'Γ', name: 'Capital Gamma', category: 'Greek', keywords: 'capital gamma upside down l corner gallows' },
  { char: 'Δ', name: 'Capital Delta (Change)', category: 'Greek', keywords: 'delta change difference triangle pyramid three sides' },
  { char: 'Θ', name: 'Capital Theta', category: 'Greek', keywords: 'capital theta circle horizontal bar inside h' },
  { char: 'Λ', name: 'Capital Lambda', category: 'Greek', keywords: 'capital lambda inverted v mountain peak tent' },
  { char: 'Ξ', name: 'Capital Xi', category: 'Greek', keywords: 'capital xi three horizontal bars stacked' },
  { char: 'Π', name: 'Capital Pi', category: 'Greek', keywords: 'capital pi doorway gate two columns roof' },
  { char: 'Σ', name: 'Capital Sigma', category: 'Greek', keywords: 'capital sigma summation zigzag sum' },
  { char: 'Φ', name: 'Capital Phi (Flux)', category: 'Greek', keywords: 'capital phi magnetic flux circle vertical bar middle' },
  { char: 'Ψ', name: 'Capital Psi', category: 'Greek', keywords: 'capital psi trident fork vertical stem' },
  { char: 'Ω', name: 'Capital Omega (Ohm)', category: 'Greek', keywords: 'omega ohm resistance horseshoe arch feet' },

  // ---- SUPERSCRIPTS & SUBSCRIPTS ----
  { char: '⁰', name: 'Superscript 0', category: 'Sup / Sub', keywords: 'superscript power 0 zero small top' },
  { char: '¹', name: 'Superscript 1', category: 'Sup / Sub', keywords: 'superscript power 1 one inverse small top' },
  { char: '²', name: 'Superscript 2 (Squared)', category: 'Sup / Sub', keywords: 'square squared power 2 two exponent top' },
  { char: '³', name: 'Superscript 3 (Cubed)', category: 'Sup / Sub', keywords: 'cube cubed power 3 three exponent top' },
  { char: '⁴', name: 'Superscript 4', category: 'Sup / Sub', keywords: 'superscript power 4 four top' },
  { char: '⁵', name: 'Superscript 5', category: 'Sup / Sub', keywords: 'superscript power 5 five top' },
  { char: '⁶', name: 'Superscript 6', category: 'Sup / Sub', keywords: 'superscript power 6 six top' },
  { char: '⁷', name: 'Superscript 7', category: 'Sup / Sub', keywords: 'superscript power 7 seven top' },
  { char: '⁸', name: 'Superscript 8', category: 'Sup / Sub', keywords: 'superscript power 8 eight top' },
  { char: '⁹', name: 'Superscript 9', category: 'Sup / Sub', keywords: 'superscript power 9 nine top' },
  { char: '⁺', name: 'Superscript Plus', category: 'Sup / Sub', keywords: 'superscript plus positive ion charge top' },
  { char: '⁻', name: 'Superscript Minus', category: 'Sup / Sub', keywords: 'superscript minus negative ion charge inverse top' },
  { char: '⁼', name: 'Superscript Equals', category: 'Sup / Sub', keywords: 'superscript equals top' },
  { char: '⁽', name: 'Superscript Open Paren', category: 'Sup / Sub', keywords: 'superscript bracket open parenthesis top' },
  { char: '⁾', name: 'Superscript Close Paren', category: 'Sup / Sub', keywords: 'superscript bracket close parenthesis top' },
  { char: 'ⁿ', name: 'Superscript n', category: 'Sup / Sub', keywords: 'superscript power n exponent nth top' },
  { char: 'ⁱ', name: 'Superscript i', category: 'Sup / Sub', keywords: 'superscript i imaginary top' },
  { char: '₀', name: 'Subscript 0', category: 'Sup / Sub', keywords: 'subscript bottom 0 zero chemistry index' },
  { char: '₁', name: 'Subscript 1', category: 'Sup / Sub', keywords: 'subscript bottom 1 one index' },
  { char: '₂', name: 'Subscript 2', category: 'Sup / Sub', keywords: 'subscript bottom 2 two h2o co2 o2 chemistry' },
  { char: '₃', name: 'Subscript 3', category: 'Sup / Sub', keywords: 'subscript bottom 3 three nh3 o3 chemistry' },
  { char: '₄', name: 'Subscript 4', category: 'Sup / Sub', keywords: 'subscript bottom 4 four ch4 so4 h2so4 chemistry' },
  { char: '₅', name: 'Subscript 5', category: 'Sup / Sub', keywords: 'subscript bottom 5 five chemistry' },
  { char: '₆', name: 'Subscript 6', category: 'Sup / Sub', keywords: 'subscript bottom 6 six c6h12o6 glucose' },
  { char: '₇', name: 'Subscript 7', category: 'Sup / Sub', keywords: 'subscript bottom 7 seven' },
  { char: '₈', name: 'Subscript 8', category: 'Sup / Sub', keywords: 'subscript bottom 8 eight' },
  { char: '₉', name: 'Subscript 9', category: 'Sup / Sub', keywords: 'subscript bottom 9 nine' },
  { char: '₊', name: 'Subscript Plus', category: 'Sup / Sub', keywords: 'subscript plus bottom' },
  { char: '₋', name: 'Subscript Minus', category: 'Sup / Sub', keywords: 'subscript minus bottom' },
  { char: '₌', name: 'Subscript Equals', category: 'Sup / Sub', keywords: 'subscript equals bottom' },

  // ---- CHEMISTRY & SCIENCE ----
  { char: '⇌', name: 'Equilibrium (Reversible)', category: 'Science', keywords: 'equilibrium reversible chemistry two half arrows harpoons opposite' },
  { char: '⇄', name: 'Forward & Reverse', category: 'Science', keywords: 'reversible arrows right left stacked reaction' },
  { char: '⟶', name: 'Long Reaction Arrow', category: 'Science', keywords: 'reaction yields arrow long right chemistry' },
  { char: '⟵', name: 'Long Left Arrow', category: 'Science', keywords: 'long left arrow reverse' },
  { char: '↑', name: 'Gas Evolved (Up Arrow)', category: 'Science', keywords: 'gas evolved up arrow upward chemistry' },
  { char: '↓', name: 'Precipitate (Down Arrow)', category: 'Science', keywords: 'precipitate down arrow downward chemistry' },
  { char: '℃', name: 'Degree Celsius', category: 'Science', keywords: 'celsius centigrade temperature degree c' },
  { char: '℉', name: 'Degree Fahrenheit', category: 'Science', keywords: 'fahrenheit temperature degree f' },
  { char: '°', name: 'Degree Sign', category: 'Science', keywords: 'degree angle temperature small circle top hollow' },
  { char: 'Å', name: 'Angstrom', category: 'Science', keywords: 'angstrom wavelength a circle ring on top' },
  { char: 'ℓ', name: 'Litre (Script l)', category: 'Science', keywords: 'litre liter volume cursive loop l' },
  { char: 'H₂O', name: 'Water (H₂O)', category: 'Science', keywords: 'water formula h2o chemistry' },
  { char: 'CO₂', name: 'Carbon Dioxide (CO₂)', category: 'Science', keywords: 'carbon dioxide co2 gas chemistry' },
  { char: 'SO₄²⁻', name: 'Sulfate Ion (SO₄²⁻)', category: 'Science', keywords: 'sulfate sulphate so4 ion chemistry' },
  { char: 'ΔH', name: 'Enthalpy Change (ΔH)', category: 'Science', keywords: 'enthalpy heat change delta h chemistry physics' },
  { char: 'm/s²', name: 'Acceleration (m/s²)', category: 'Science', keywords: 'acceleration meter per second squared physics' },
  { char: 'mol⁻¹', name: 'Per Mole (mol⁻¹)', category: 'Science', keywords: 'per mole molar chemistry unit' },
  { char: 'µm', name: 'Micrometer (µm)', category: 'Science', keywords: 'micrometer micron wavelength biology physics' },
  { char: 'ℏ', name: 'Reduced Planck (h-bar)', category: 'Science', keywords: 'planck hbar quantum h with bar slash' },
  { char: '♂', name: 'Male Symbol', category: 'Science', keywords: 'male biology circle arrow top right mars' },
  { char: '♀', name: 'Female Symbol', category: 'Science', keywords: 'female biology circle plus bottom venus' },

  // ---- GEOMETRY & SHAPES ----
  { char: '∠', name: 'Angle', category: 'Geometry', keywords: 'angle geometry corner slanted l wedge' },
  { char: '∟', name: 'Right Angle (90°)', category: 'Geometry', keywords: 'right angle 90 degrees corner square l' },
  { char: '∡', name: 'Measured Angle', category: 'Geometry', keywords: 'measured angle arc corner' },
  { char: '△', name: 'Triangle (Empty)', category: 'Geometry', keywords: 'triangle empty outline delta three sides shape' },
  { char: '▲', name: 'Triangle (Filled)', category: 'Geometry', keywords: 'triangle filled solid black pointer up' },
  { char: '▽', name: 'Inverted Triangle', category: 'Geometry', keywords: 'triangle upside down pointing down empty' },
  { char: '▼', name: 'Filled Down Triangle', category: 'Geometry', keywords: 'triangle filled solid down' },
  { char: '□', name: 'Square (Empty)', category: 'Geometry', keywords: 'square box empty rectangle four sides outline' },
  { char: '■', name: 'Square (Filled)', category: 'Geometry', keywords: 'square box solid filled black block' },
  { char: '▭', name: 'Rectangle', category: 'Geometry', keywords: 'rectangle horizontal box outline' },
  { char: '▱', name: 'Parallelogram', category: 'Geometry', keywords: 'parallelogram slanted rectangle rhombus' },
  { char: '◇', name: 'Diamond / Rhombus', category: 'Geometry', keywords: 'diamond rhombus kite rotated square empty' },
  { char: '◆', name: 'Filled Diamond', category: 'Geometry', keywords: 'diamond rhombus solid black filled' },
  { char: '○', name: 'Circle (Empty)', category: 'Geometry', keywords: 'circle ring round hollow o loop' },
  { char: '●', name: 'Circle (Filled)', category: 'Geometry', keywords: 'circle dot solid filled black disc' },
  { char: '⊙', name: 'Circle with Dot', category: 'Geometry', keywords: 'circle center dot target sun bullseye' },
  { char: '◯', name: 'Large Circle', category: 'Geometry', keywords: 'large circle big ring o shape' },
  { char: '⬟', name: 'Pentagon', category: 'Geometry', keywords: 'pentagon five sides polygon shape' },
  { char: '⬡', name: 'Hexagon', category: 'Geometry', keywords: 'hexagon six sides benzene ring honeycomb' },
  { char: '⌒', name: 'Arc', category: 'Geometry', keywords: 'arc curve rainbow semicircle top' },
  { char: '◀', name: 'Left Pointer', category: 'Geometry', keywords: 'left triangle arrow filled' },
  { char: '▶', name: 'Right Pointer', category: 'Geometry', keywords: 'right triangle arrow play filled' },

  // ---- ARROWS & LOGIC ----
  { char: '→', name: 'Right Arrow', category: 'Arrows', keywords: 'right arrow implies yields go next point' },
  { char: '←', name: 'Left Arrow', category: 'Arrows', keywords: 'left arrow back reverse point' },
  { char: '↔', name: 'Left-Right Arrow', category: 'Arrows', keywords: 'double arrow both ways horizontal bidirectional' },
  { char: '↕', name: 'Up-Down Arrow', category: 'Arrows', keywords: 'double arrow vertical up down' },
  { char: '↗', name: 'North-East Arrow', category: 'Arrows', keywords: 'diagonal up right arrow increase' },
  { char: '↘', name: 'South-East Arrow', category: 'Arrows', keywords: 'diagonal down right arrow decrease' },
  { char: '↙', name: 'South-West Arrow', category: 'Arrows', keywords: 'diagonal down left arrow' },
  { char: '↖', name: 'North-West Arrow', category: 'Arrows', keywords: 'diagonal up left arrow' },
  { char: '⇒', name: 'Implies (Double Right)', category: 'Arrows', keywords: 'implies therefore double right arrow thick' },
  { char: '⇐', name: 'Implied By (Double Left)', category: 'Arrows', keywords: 'implied double left arrow thick' },
  { char: '⇔', name: 'If and Only If (iff)', category: 'Arrows', keywords: 'iff if and only if double arrow both ways equivalent' },
  { char: '⇑', name: 'Double Up Arrow', category: 'Arrows', keywords: 'double up arrow thick' },
  { char: '⇓', name: 'Double Down Arrow', category: 'Arrows', keywords: 'double down arrow thick' },
  { char: '↦', name: 'Maps To', category: 'Arrows', keywords: 'maps to function vertical bar arrow right' },
  { char: '↪', name: 'Hook Right Arrow', category: 'Arrows', keywords: 'hook arrow right curved turn' },
  { char: '↩', name: 'Hook Left Arrow', category: 'Arrows', keywords: 'hook arrow left return undo' },
  { char: '↻', name: 'Clockwise Circle Arrow', category: 'Arrows', keywords: 'clockwise refresh rotate circle arrow' },
  { char: '↺', name: 'Counterclockwise Arrow', category: 'Arrows', keywords: 'anticlockwise counterclockwise undo rotate arrow' },
  { char: '➜', name: 'Heavy Right Arrow', category: 'Arrows', keywords: 'bold heavy thick right arrow bullet' },
  { char: '➤', name: 'Pointer Arrow', category: 'Arrows', keywords: 'dart pointer arrowhead triangle right' },

  // ---- FRACTIONS & SPECIAL NUMBERS ----
  { char: '½', name: 'One Half', category: 'Fractions', keywords: 'half 1/2 fraction one over two' },
  { char: '⅓', name: 'One Third', category: 'Fractions', keywords: 'third 1/3 fraction' },
  { char: '⅔', name: 'Two Thirds', category: 'Fractions', keywords: 'two thirds 2/3 fraction' },
  { char: '¼', name: 'One Quarter', category: 'Fractions', keywords: 'quarter fourth 1/4 fraction' },
  { char: '¾', name: 'Three Quarters', category: 'Fractions', keywords: 'three quarters 3/4 fraction' },
  { char: '⅕', name: 'One Fifth', category: 'Fractions', keywords: 'fifth 1/5 fraction' },
  { char: '⅖', name: 'Two Fifths', category: 'Fractions', keywords: 'two fifths 2/5 fraction' },
  { char: '⅗', name: 'Three Fifths', category: 'Fractions', keywords: 'three fifths 3/5 fraction' },
  { char: '⅘', name: 'Four Fifths', category: 'Fractions', keywords: 'four fifths 4/5 fraction' },
  { char: '⅙', name: 'One Sixth', category: 'Fractions', keywords: 'sixth 1/6 fraction' },
  { char: '⅚', name: 'Five Sixths', category: 'Fractions', keywords: 'five sixths 5/6 fraction' },
  { char: '⅛', name: 'One Eighth', category: 'Fractions', keywords: 'eighth 1/8 fraction' },
  { char: '⅜', name: 'Three Eighths', category: 'Fractions', keywords: 'three eighths 3/8 fraction' },
  { char: '⅝', name: 'Five Eighths', category: 'Fractions', keywords: 'five eighths 5/8 fraction' },
  { char: '⅞', name: 'Seven Eighths', category: 'Fractions', keywords: 'seven eighths 7/8 fraction' },
  { char: '‰', name: 'Per Mille', category: 'Fractions', keywords: 'per mille thousand percent two zeros bottom' },
  { char: '‱', name: 'Basis Point', category: 'Fractions', keywords: 'basis point ten thousand three zeros' },
  { char: '№', name: 'Numero Sign', category: 'Fractions', keywords: 'number numero no symbol' },

  // ---- CURRENCY & UNITS ----
  { char: '₹', name: 'Indian Rupee', category: 'Currency & Units', keywords: 'indian rupee inr money currency r two horizontal lines' },
  { char: '$', name: 'Dollar', category: 'Currency & Units', keywords: 'dollar usd money s vertical line' },
  { char: '€', name: 'Euro', category: 'Currency & Units', keywords: 'euro eur currency c two horizontal bars' },
  { char: '£', name: 'Pound Sterling', category: 'Currency & Units', keywords: 'pound gbp money currency curly l bar' },
  { char: '¥', name: 'Yen / Yuan', category: 'Currency & Units', keywords: 'yen yuan jpy cny y two bars' },
  { char: '¢', name: 'Cent', category: 'Currency & Units', keywords: 'cent money c vertical slash' },
  { char: '₩', name: 'Won', category: 'Currency & Units', keywords: 'won krw w two horizontal bars' },
  { char: '₿', name: 'Bitcoin', category: 'Currency & Units', keywords: 'bitcoin btc crypto b two vertical lines' },
  { char: '%', name: 'Percent', category: 'Currency & Units', keywords: 'percent percentage slash two circles' },
  { char: 'µ', name: 'Micro Sign', category: 'Currency & Units', keywords: 'micro mu unit left tail' },
  { char: '㎡', name: 'Square Meter', category: 'Currency & Units', keywords: 'square meter area m2 unit' },
  { char: '㎥', name: 'Cubic Meter', category: 'Currency & Units', keywords: 'cubic meter volume m3 unit' },

  // ---- EDITORIAL & PUNCTUATION ----
  { char: '—', name: 'Em Dash', category: 'Editorial', keywords: 'em dash long horizontal line break' },
  { char: '–', name: 'En Dash', category: 'Editorial', keywords: 'en dash medium range hyphen' },
  { char: '…', name: 'Ellipsis', category: 'Editorial', keywords: 'ellipsis three dots blank pause' },
  { char: '‘', name: 'Left Single Quote', category: 'Editorial', keywords: 'single quote open apostrophe' },
  { char: '’', name: 'Right Single Quote', category: 'Editorial', keywords: 'single quote close apostrophe' },
  { char: '“', name: 'Left Double Quote', category: 'Editorial', keywords: 'double quote open speech marks' },
  { char: '”', name: 'Right Double Quote', category: 'Editorial', keywords: 'double quote close speech marks' },
  { char: '«', name: 'Left Guillemet', category: 'Editorial', keywords: 'guillemet double chevron left quote' },
  { char: '»', name: 'Right Guillemet', category: 'Editorial', keywords: 'guillemet double chevron right quote' },
  { char: '•', name: 'Bullet', category: 'Editorial', keywords: 'bullet point dot list solid circle' },
  { char: '·', name: 'Middle Dot', category: 'Editorial', keywords: 'middle dot center point interpunct' },
  { char: '†', name: 'Dagger', category: 'Editorial', keywords: 'dagger cross footnote tall' },
  { char: '‡', name: 'Double Dagger', category: 'Editorial', keywords: 'double dagger footnote' },
  { char: '§', name: 'Section Sign', category: 'Editorial', keywords: 'section s curve double loop law' },
  { char: '¶', name: 'Pilcrow (Paragraph)', category: 'Editorial', keywords: 'paragraph pilcrow backwards p double stem' },
  { char: '©', name: 'Copyright', category: 'Editorial', keywords: 'copyright circle c' },
  { char: '®', name: 'Registered', category: 'Editorial', keywords: 'registered trademark circle r' },
  { char: '™', name: 'Trademark', category: 'Editorial', keywords: 'trademark tm small top' },
  { char: '※', name: 'Reference Mark', category: 'Editorial', keywords: 'reference mark x four dots' },

  // ---- MARKS ----
  { char: '✓', name: 'Check Mark', category: 'Marks', keywords: 'check tick correct right yes' },
  { char: '✔', name: 'Heavy Check Mark', category: 'Marks', keywords: 'bold thick check tick correct' },
  { char: '✗', name: 'Ballot X', category: 'Marks', keywords: 'cross x wrong incorrect no' },
  { char: '✘', name: 'Heavy Ballot X', category: 'Marks', keywords: 'bold thick cross x wrong' },
  { char: '★', name: 'Solid Star', category: 'Marks', keywords: 'star filled black five point rating' },
  { char: '☆', name: 'Outline Star', category: 'Marks', keywords: 'star empty hollow five point' },
  { char: '✦', name: 'Four-Point Star', category: 'Marks', keywords: 'sparkle four point diamond star' },
  { char: '❖', name: 'Diamond Cluster', category: 'Marks', keywords: 'four diamonds flower ornament bullet' },
  { char: '◉', name: 'Fisheye / Bullseye', category: 'Marks', keywords: 'circle dot ring target filled center' },
  { char: '◎', name: 'Double Circle', category: 'Marks', keywords: 'concentric double ring circle' },
];

/**
 * Multi-token relevance search matching symbol character, name, category,
 * functional meaning, and visual design description.
 */
export function searchSymbols(query: string, category: SymbolCategory | 'All'): SymbolEntry[] {
  const q = query.trim().toLowerCase();
  const base =
    category === 'All' ? SYMBOL_BANK : SYMBOL_BANK.filter((s) => s.category === category);

  if (!q) return base;

  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: Array<{ entry: SymbolEntry; score: number }> = [];
  for (const entry of SYMBOL_BANK) {
    if (category !== 'All' && entry.category !== category && tokens.length === 0) continue;
    const hayName = entry.name.toLowerCase();
    const hayKw = `${hayName} ${entry.category.toLowerCase()} ${entry.keywords.toLowerCase()}`;

    if (entry.char.toLowerCase() === q) {
      scored.push({ entry, score: 100 });
      continue;
    }

    let score = 0;
    let matched = 0;
    for (const tok of tokens) {
      if (hayName === tok) {
        score += 30;
        matched++;
      } else if (hayName.startsWith(tok)) {
        score += 18;
        matched++;
      } else if (hayName.includes(tok)) {
        score += 12;
        matched++;
      } else if (hayKw.includes(tok)) {
        score += 6;
        matched++;
      }
    }

    if (matched > 0) {
      // Bonus if ALL words matched
      if (matched === tokens.length) score += 20;
      if (category !== 'All' && entry.category === category) score += 3;
      scored.push({ entry, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map((s) => s.entry);
}
