// Study durations by country and degree (in years)
// Based on the PDF: مدد_الدراسة_حسب_الدولة
// Policy date: 6/12/1445 hijri — after this date, only ONE extension is allowed per student

export interface StudyDuration {
  country: string;
  language: number;
  masters: number;
  phd: number;
  fellowship: number;
}

export const STUDY_DURATIONS: StudyDuration[] = [
  { country: "امريكا", language: 1, masters: 3, phd: 5, fellowship: 2 },
  { country: "بريطانيا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "كندا", language: 1, masters: 2, phd: 5, fellowship: 2 },
  { country: "استراليا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "ايرلندا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "المانيا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "فرنسا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "اسبانيا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "هولندا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "السعودية", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "ماليزيا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "النمسا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "السويد", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "نيوزلندا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "سنغافورة", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "اليابان", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "الصين", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "بلجيكا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "سويسرا", language: 1, masters: 2, phd: 4, fellowship: 2 },
  { country: "ايطاليا", language: 1, masters: 2, phd: 4, fellowship: 2 },
];

// Policy date in Hijri: 6/12/1445
// After this date, each student is allowed only ONE extension
export const POLICY_DATE_HIJRI = "1445-12-06";
export const POLICY_DATE_GREGORIAN = "2024-06-13";

export function getStudyDuration(country: string, degree: string): number {
  const entry = STUDY_DURATIONS.find(
    (d) => d.country === country || d.country.includes(country) || country.includes(d.country)
  );
  if (!entry) return 3; // default

  if (degree.includes("الدكتوراه") || degree.includes("دكتوراه")) return entry.phd;
  if (degree.includes("الماجستير") || degree.includes("ماجستير")) return entry.masters;
  if (degree.includes("الزمالة") || degree.includes("زمالة") || degree.includes("التخصص")) return entry.fellowship;
  if (degree.includes("اللغة")) return entry.language;
  return entry.masters;
}

// Calculate allowed extension duration based on policy
export function calculateAllowedExtension(
  country: string,
  degree: string,
  isAfterPolicy: boolean
): { allowedYears: number; maxExtensions: number; explanation: string } {
  const studyYears = getStudyDuration(country, degree);

  if (isAfterPolicy) {
    return {
      allowedYears: studyYears,
      maxExtensions: 1,
      explanation: `بعد قرار 6/12/1445: يُسمح بتمديد واحد فقط بحد أقصى ${studyYears} سنة لدرجة ${degree} في ${country}`,
    };
  }
  return {
    allowedYears: studyYears,
    maxExtensions: 99,
    explanation: `قبل قرار 6/12/1445: لا يحد لعدد التمديدات، مدة كل تمديد حتى ${studyYears} سنة لدرجة ${degree} في ${country}`,
  };
}
