import mysql.connector

def connect_db():
    # Kết nối tới MySQL
    db = mysql.connector.connect(
        host="localhost",
        user="root",
        password="08082004",
        database="smartdoor"
    )

    cursor = db.cursor()
    return db, cursor