from sql.connect_db import connect_db

def delete_face_data(face_id):
    """Xóa khuôn mặt khỏi database"""
    db, cursor = connect_db()
    
    sql = "DELETE FROM faces WHERE id = %s"
    val = (face_id,)
    
    cursor.execute(sql, val)
    db.commit()
    
    print(f"✅ Đã xóa {cursor.rowcount} record")
    
    db.close()
    cursor.close()
    
    return cursor.rowcount > 0

if __name__ == "__main__":
    # Test
    delete_face_data("test-id")
