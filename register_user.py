import requests

url = "http://localhost:8000/api/v1/auth/register"
data = {
    "username": "admin",
    "password": "admin123",
    "email": "admin@example.com",
    "role": "admin"
}

response = requests.post(url, json=data)
print(response.json())
