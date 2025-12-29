from sql.connect_db import connect_db

def insert_face_data(face_id,name, role, note):
    db, cursor = connect_db()
    sql = "UPDATE faces SET name=%s, role=%s, note=%s WHERE id=%s"
    val = (name, role, note, face_id)
    cursor.execute(sql, val)
    db.commit()
    print(cursor.rowcount, "record inserted.")

    db.close()
    cursor.close()