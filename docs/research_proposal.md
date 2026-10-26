# CIS 602: Research Project Questionnaire

**Name:** Asutosh Basnet

## 1. Title of Research Project

Comparing Web-Based and Manual Scheduling Methods in Nursing Simulation: A Simulation-Based Evaluation of Scheduling Efficiency and Automated Conflict Detection.

## 2. Why are you interested in this research project?

Nursing simulation depends on tightly coordinated scheduling of limited resources: high-fidelity manikins, simulation rooms, faculty facilitators, and rotating student groups, and this is still frequently managed manually via spreadsheets, paper sign-up sheets, or email with no automated way to catch conflicts across rooms, equipment, and faculty. I'm interested in whether a purpose-built web-based scheduling platform like this can measurably outperform manual coordination in scheduling efficiency.

## 3. Why is this research worth doing? What specific problem or gap does your research address?

Evidence from hospital nurse shift scheduling and medical resident rotation scheduling shows automated platforms cut administrative time by 67–80% and improve schedule quality (Perelstein et al.; Wright et al.). However, no published research evaluates automated conflict-detection scheduling platforms specifically in nursing simulation centers, which involve unique constraints like standardized patient availability/training, equipment maintenance windows, and curriculum-aligned scenario scheduling not addressed in prior scheduling research. This study fills that gap through a simulation-based computational evaluation, comparing an automated conflict-detection platform against a manual baseline across scheduling scenarios reflecting these nursing-simulation-specific constraints, guided by INACSL Standards of Best Practice for defining realistic constraints.

## 4. What technical skills are needed to complete the project?

- **Frontend:** JavaScript, Vue/React
- **Backend:** Node.js, Express, REST API design
- **Database:** MySQL (schema design for rooms, equipment, faculty, and student-group bookings)
- **Containerization/deployment:** Docker and Docker Compose, to package the frontend, backend, and MySQL database into a single reproducible stack that installs and runs identically on Windows or Linux machines
- **Data backup/maintenance:** scripting scheduled database backups (mysqldump via cron/Task Scheduler) with an offsite copy for data safety
- **Scheduling/conflict-detection logic** (room, equipment, and faculty overlap checks), which extends REST API experience into more complex business rules
- **Synthetic data generation scripting** (scenario generators simulating rooms, faculty, equipment, and booking requests)
- **Statistical analysis in R** to compare efficiency and conflict-detection metrics between the manual baseline and automated platform
- **Domain familiarity** with nursing simulation scheduling constraints, gained through informal consultation with the simulation department

## 5. Do you currently have these skills?

I have intermediate web development experience (frontend framework plus a backend language and relational database), so I can build the scheduling application and its conflict-detection logic. My main gaps are in synthetic data generation scripting and R-based statistical analysis (paired t-tests, effect sizes). To close these during the semester, I plan to consult informally with the simulation department early (Initial Research/Planning phase) to calibrate realistic scenario parameters, and work on scenario-generation scripting before the Data Analysis phase.

## 6. Have you worked on a similar project before?

I have built full-stack web applications with database-backed features before. This project will expand my expertise into conflict-resolution/scheduling logic and into simulation-based evaluation methodology. Generating synthetic test scenarios and analyzing algorithmic performance statistically in R is new territory for me beyond standard software development.

## 7. Describe your approach to conducting the research.

This is a simulation-based, quasi-experimental evaluation using paired synthetic scenarios. I'll generate scheduling scenarios at varying complexity levels (rooms, faculty, equipment, standardized patients), calibrated with informal input and consultation from the simulation department, and run each through two conditions: a manual baseline modeled coordination, and my automated platform. For each run I'll log conflict rate, time-to-generate-schedule, and resource utilization, then compare the two conditions in R using paired t-tests. Since this relies on synthetic rather than real observed data, findings should be treated as preliminary evidence of feasibility, with real-world validation left as future work.

## 8. What will you submit as the final product of your research?

A research report and web application.

## 9. Timeline

| Milestone | Completion Date |
| --- | --- |
| Initial Research/Planning Phase (literature review, defining scope) | 09/15/26 |
| Data Analysis or Testing Phase | 09/29/26 |
| Dry Run Preparation (Mid October) | 10/13/26 |
| Final Development Phase | 11/03/26 |
| Final Presentation Preparation (Late April) | 11/24/26 |

## References

Elizabeth Perelstein, Ariella Rose, Young-Chae Hong, Amy Cohn, and Micah T. Long. 2016. Automation Improves Schedule Quality and Increases Scheduling Efficiency for Residents. *Journal of Graduate Medical Education* 8, 1 (February 2016), 45–49. https://doi.org/10.4300/jgme-d-15-00154.1

Christina Wright, Peggy McCartt, Diane Raines, and Marilyn H. Oermann. 2017. Implementation and Evaluation of Self-Scheduling in a Hospital System. *Journal for Nurses in Professional Development* 33, 1 (January 2017), 19–24. https://doi.org/10.1097/nnd.0000000000000324

2017. INACSL Standards of Best Practice: Simulation: Operations. *Clinical Simulation in Nursing* 13, 12 (December 2017), 681–687. https://doi.org/10.1016/j.ecns.2017.10.005
