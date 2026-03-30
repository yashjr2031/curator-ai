export interface AnalysisResult {
  candidate_name: string;
  current_role: string;
  location: string;
  summary: string;
  resume_score: number;
  score_label: string;
  cultural_alignment: number;
  technical_depth: string;
  expectation_match: string;
  ai_agility: string;
  core_competencies: string[];
  identified_gaps: string[];
  optimized_career_paths: {
    role: string;
    description: string;
    match_percentage: number;
  }[];
}
