from sql.connect_db import connect_db

def get_name(face_id):
    db, cursor = connect_db()
    sql = "SELECT name FROM faces WHERE id=%s"
    val = (face_id,)
    cursor.execute(sql, val)
    result = cursor.fetchone()

    db.close()
    cursor.close()

    if result:
        return result[0]
    else:
        return None
    
if __name__ == "__main__":
    test_id = "7691670b-c5f5-11f0-afd6-5811223ef66c"
    print(get_name(test_id))