@echo off
cd /d "C:\Users\Gabriel\Desktop\projetos\projeto_integrador\EPI_GUARD\EPI_GUARD\backend"
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
pause