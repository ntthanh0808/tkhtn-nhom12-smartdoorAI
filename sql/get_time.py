from sql.connect_db import connect_db
from datetime import datetime

def get_time_data():
    query = "SELECT name, time FROM history ORDER BY time DESC"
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