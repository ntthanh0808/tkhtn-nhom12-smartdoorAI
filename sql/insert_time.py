from sql.connect_db import connect_db
import datetime

def insert_time_data(event_name, event_time=None):
    db, cursor = connect_db()
    sql = "INSERT INTO history (name, time) VALUES (%s, %s)"
    if event_time is None:
        event_time = datetime.datetime.now()
    val = (event_name, event_time)
    cursor.execute(sql, val)
    db.commit()
    print(cursor.rowcount, "record inserted.")

    db.close()
    cursor.close()