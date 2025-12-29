import mysql.connector

# Kết nối tới MySQL
mydb = mysql.connector.connect(
    host="localhost",       # hoặc địa chỉ IP của server MySQL
    user="root",            # tài khoản MySQL của bạn
    password="08082004",  # mật khẩu MySQL
    database="Smartdoor"       # tên database (nếu chưa có, có thể bỏ dòng này)
)

# Kiểm tra kết nối
if mydb.is_connected():
    print("✅ Kết nối MySQL thành công!")

    # Tạo con trỏ để thực hiện truy vấn
    cursor = mydb.cursor()

    # Thực thi truy vấn mẫu
    cursor.execute("SHOW DATABASES")

    print("📂 Danh sách database:")
    for db in cursor:
        print(" -", db[0])

    # Đóng kết nối
    cursor.close()
    mydb.close()
else:
    print("❌ Kết nối thất bại!")
