from sql.connect_db import connect_db
import json
from datetime import datetime

def get_all_faces():
    query = "SELECT * FROM faces"
    db, cursor = connect_db()
    cursor.execute(query)
    results = cursor.fetchall()

    # Convert datetime to string
    converted_results = []
    for row in results:
        converted_row = list(row)
        for i, val in enumerate(converted_row):
            if isinstance(val, datetime):
                converted_row[i] = val.isoformat()
        converted_results.append(converted_row)

    db.close()
    cursor.close()

    return converted_results

if __name__ == "__main__":
    get_all_faces()