# Gradebook

Web app that records student grades. Python (Flask) REST API, SQLite (SQL) database, HTML/CSS/JavaScript front end.

## Run
Needs Python 3.9 or newer.

    python -m pip install -r requirements.txt
    python app.py

Open http://127.0.0.1:5000. The database `gradebook.db` is created with sample data on first run.
Delete that file to reset.

## Test

    python -m unittest -v

## Requirements covered
| Requirement | Where |
|---|---|
| CRUD for mst_student | Student Master screen, `/api/students` |
| CRUD for mst_subject | Subject Master screen, `/api/subjects` |
| Remarks = PASS if grade >= 75, else FAIL | Generated column in `schema.sql` |
| Remarks not manually entered | Read-only field; API rejects it; database blocks writes |
| View: student, subject, grade, remarks | Gradebook View, SQL view `vw_gradebook` |
| Search by student name | Search box (case-insensitive, partial match) |
| Filter All / Pass / Fail | Filter buttons, works together with search |

## Assumptions
- Tables follow the specification: each `mst_student` row holds one subject and one grade.
- Grades are whole numbers from 0 to 100.
- A subject that has grade records cannot be deleted.
- No login, as none was requested. Intended to run locally.
