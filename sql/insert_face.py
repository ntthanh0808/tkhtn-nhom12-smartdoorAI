from sql.connect_db import connect_db
import uuid

def insert_face_data(name, role, note):
    db, cursor = connect_db()
    face_id = str(uuid.uuid4())
    sql = "INSERT INTO faces (id, name, role, note) VALUES (%s, %s, %s, %s)"
    val = (face_id,name, role, note)
    cursor.execute(sql, val)
    db.commit()
    print(cursor.rowcount, "record inserted.")

    db.close()
    cursor.close()