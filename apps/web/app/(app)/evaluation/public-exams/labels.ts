/** The stages of public exams, in the order the forms offer them (backend ADR-0042). */
import type { PublicExamStage } from '../../../../lib/types';

export const STAGES: Record<PublicExamStage, string> = {
  FIRST_YEAR: '1st year board exam',
  FIRST_YEAR_BETTERMENT: '1st year betterment',
  SECOND_YEAR: '2nd year board exam',
  ENTRANCE: 'Entrance exam',
};
