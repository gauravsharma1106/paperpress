import { ExamTemplate } from '@/types/exam';

export const DEFAULT_TEMPLATE: ExamTemplate = {
  id: 'template_default',
  name: 'Standard Secondary School Examination',
  institution: {
    name: 'ST. XAVIER SENIOR SECONDARY SCHOOL',
    subHeader: 'Affiliated to CBSE, New Delhi | ISO 9001:2015 Certified',
    logoUrl: '',
    logoPosition: 'center',
  },
  examTitle: 'ANNUAL EXAMINATION (2026 - 2027)',
  metadata: {
    subject: 'SCIENCE & MATHEMATICS',
    gradeClass: 'CLASS X',
    date: '15 March 2027',
    duration: '3 Hours',
    maxMarks: 80,
    showStudentDetailsBox: true,
    showInstructions: false,
  },
  instructions: [
    'The question paper comprises Four Sections: A, B, C, and D. There are 25 questions in total.',
    'All questions are compulsory. Internal choice is provided in some questions.',
    'Section A contains Multiple Choice Questions carrying 1 mark each.',
    'Section B contains Short Answer Type-I questions carrying 2 marks each.',
    'Section C contains Short Answer Type-II questions carrying 3 marks each.',
    'Section D contains Long Answer Type questions carrying 5 marks each.',
    'Use of calculators or any electronic gadgets is strictly prohibited.',
  ],
  styling: {
    pageSize: 'A4',
    margins: 'normal',
    columnLayout: 'single',
    fontFamily: 'serif',
    fontSize: 'base',
    watermarkText: 'ST. XAVIER SCHOOL',
    watermarkOpacity: 0.08,
  },
};

export const SAMPLE_SCIENCE_RAW_TEXT = `SECTION A: MULTIPLE CHOICE QUESTIONS
All questions carry 1 mark each.

1. Which of the following gas is evolved when zinc granules react with dilute sulphuric acid? [1 Mark]
(a) Oxygen
(b) Nitrogen
(c) Hydrogen
(d) Carbon dioxide
Ans: (c) Hydrogen

2. The focal length of a spherical mirror of radius of curvature 30 cm is: [1 Mark]
(a) 15 cm
(b) 30 cm
(c) 60 cm
(d) 10 cm
Ans: (a) 15 cm

3. Which plant hormone promotes cell division in plants? [1 Mark]
(a) Auxin
(b) Gibberellin
(c) Cytokinin
(d) Abscisic acid
Ans: (c) Cytokinin

4. The chemical formula of bleaching powder is: [1 Mark]
(a) CaOCl2
(b) Ca(OH)2
(c) CaCO3
(d) CaCl2
Ans: (a) CaOCl2

SECTION B: SHORT ANSWER QUESTIONS
Answer all questions. Each question carries 2 marks.

5. State Ohm's law and write its mathematical equation V = I \\times R. [2 Marks]
Ans: Ohm's law states that electric current through a conductor between two points is directly proportional to voltage across the two points.

6. Differentiate between biodegradable and non-biodegradable wastes with suitable examples. [2 Marks]

7. What happens when silver chloride is exposed to sunlight? Write the balanced chemical reaction. [2 Marks]
OR
Write two properties of ionic compounds and explain why they have high melting points. [2 Marks]

SECTION C: SHORT ANSWER QUESTIONS (TYPE II)
Each question carries 3 marks.

8. Draw a labeled diagram of the human respiratory system and explain the function of alveoli. [3 Marks]

9. A convex lens has a focal length of 20 cm. At what distance should an object be placed in front of it so that it forms an inverted image of the same size? Calculate magnification. [3 Marks]

10. Explain the process of electrolytic refining of copper with a neat schematic representation. [3 Marks]

SECTION D: LONG ANSWER QUESTIONS
Each question carries 5 marks.

11. (a) Derive the expression for the equivalent resistance of three resistors connected in parallel.
(b) Three resistors of 2 \\Omega, 3 \\Omega, and 6 \\Omega are connected in parallel. Find their combined resistance. [5 Marks]

12. Describe Mendel's dihybrid cross experiment. Show the phenotypic ratio obtained in the F2 generation with the help of a Punnett square. [5 Marks]
`;

export const SAMPLE_MATH_RAW_TEXT = `SECTION A: OBJECTIVE TYPE QUESTIONS
Each question carries 1 mark.

1. If the quadratic equation x^2 - 4x + k = 0 has equal real roots, then the value of k is: [1]
(a) 2
(b) 4
(c) -4
(d) 16
Ans: (b) 4

2. The 10th term of the arithmetic progression 2, 7, 12, ... is: [1]
(a) 47
(b) 52
(c) 42
(d) 37
Ans: (a) 47

3. The distance between the points P(2, 3) and Q(4, 1) is: [1]
(a) 2\\sqrt{2}
(b) 4
(c) 8
(d) 2
Ans: (a) 2\\sqrt{2}

SECTION B: SHORT ANSWER QUESTIONS
Each question carries 2 marks.

4. Find the roots of the quadratic equation 2x^2 - 5x + 3 = 0 using the quadratic formula. [2]

5. Prove that \\sqrt{5} is an irrational number. [2]

6. Evaluate: \\frac{\\sin 30^\\circ + \\tan 45^\\circ - \\csc 60^\\circ}{\\sec 30^\\circ + \\cos 60^\\circ + \\cot 45^\\circ} [2]

SECTION C: LONG ANSWER QUESTIONS
Each question carries 3 marks.

7. Solve the following pair of linear equations graphically:
2x + y = 6
2x - y = 2 [3]
OR
The sum of a two-digit number and the number obtained by reversing the digits is 66. If the digits differ by 2, find the number. [3]

8. Prove the trigonometric identity:
\\frac{\\tan \\theta}{1 - \\cot \\theta} + \\frac{\\cot \\theta}{1 - \\tan \\theta} = 1 + \\sec \\theta \\csc \\theta [3]
`;

export const SAMPLE_HINDI_BILINGUAL_RAW_TEXT = `खण्ड क / SECTION A (वस्तुनिष्ठ प्रश्न / Objective Type)
सभी प्रश्न 1 अंक के हैं। / Each question carries 1 mark.

1. प्रकाश संश्लेषण की क्रिया में कौन-सी गैस उत्सर्जित होती है? / Which gas is released during photosynthesis? [1]
(a) नाइट्रोजन / Nitrogen
(b) ऑक्सीजन / Oxygen
(c) कार्बन डाइऑक्साइड / Carbon Dioxide
(d) हाइड्रोजन / Hydrogen
Ans: (b) ऑक्सीजन / Oxygen

2. भारत के संविधान के जनक किसे कहा जाता है? / Who is known as the father of Indian Constitution? [1]
(a) महात्मा गांधी / Mahatma Gandhi
(b) डॉ. बी. आर. अम्बेडकर / Dr. B. R. Ambedkar
(c) जवाहरलाल नेहरू / Jawaharlal Nehru
(d) सरदार पटेल / Sardar Patel
Ans: (b) डॉ. बी. आर. अम्बेडकर

खण्ड ख / SECTION B (लघु उत्तरीय प्रश्न / Short Answer)
प्रत्येक प्रश्न 2 अंक का है। / Each question carries 2 marks.

3. पर्यावरण प्रदूषण के दो मुख्य कारण एवं उन्हें रोकने के उपाय लिखिए। [2]
OR
ग्लोबल वार्मिंग क्या है? इसके दो प्रमुख दुष्प्रभाव बताइए। [2]

4. जलियांवाला बाग हत्याकांड पर संक्षिप्त टिप्पणी लिखिए। [2]
`;
