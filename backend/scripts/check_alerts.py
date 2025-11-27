"""
Script para verificar alertas no banco de dados
"""
import sys
import os
from datetime import datetime

# Adiciona o diretório backend ao path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app.db.session import SessionLocal
from app.db.base import Alert, Camera

def check_alerts():
    db = SessionLocal()
    try:
        # Contar total de alertas
        total_alerts = db.query(Alert).count()
        print(f"\n{'='*60}")
        print(f"📊 TOTAL DE ALERTAS NO BANCO: {total_alerts}")
        print(f"{'='*60}\n")
        
        if total_alerts == 0:
            print("❌ Nenhum alerta encontrado no banco de dados.")
            print("⚠️  Os alertas devem ser registrados quando há violações de EPI.\n")
            return
        
        # Listar os últimos 20 alertas
        alerts = db.query(Alert).order_by(Alert.timestamp.desc()).limit(20).all()
        
        print("📋 ÚLTIMOS 20 ALERTAS:\n")
        print(f"{'ID':<6} {'Câmera':<10} {'Tipo':<20} {'Data/Hora':<20} {'Resolvido':<10}")
        print("-" * 80)
        
        for alert in alerts:
            # Buscar informações da câmera
            camera = db.query(Camera).filter(Camera.id == alert.camera_id).first()
            camera_name = camera.name if camera else f"ID {alert.camera_id}"
            
            timestamp_str = alert.timestamp.strftime('%d/%m/%Y %H:%M:%S')
            resolved_str = "✅ Sim" if alert.is_resolved else "❌ Não"
            
            print(f"{alert.id:<6} {camera_name:<10} {alert.alert_type:<20} {timestamp_str:<20} {resolved_str:<10}")
        
        # Estatísticas
        print("\n" + "="*80)
        print("📈 ESTATÍSTICAS:\n")
        
        resolved_count = db.query(Alert).filter(Alert.is_resolved == True).count()
        unresolved_count = db.query(Alert).filter(Alert.is_resolved == False).count()
        
        print(f"✅ Alertas resolvidos: {resolved_count}")
        print(f"❌ Alertas pendentes: {unresolved_count}")
        
        # Alertas por tipo
        print("\n📊 Alertas por tipo:")
        from sqlalchemy import func
        alert_types = db.query(
            Alert.alert_type, 
            func.count(Alert.id).label('count')
        ).group_by(Alert.alert_type).all()
        
        for alert_type, count in alert_types:
            print(f"  • {alert_type}: {count}")
        
        # Alertas por câmera
        print("\n📹 Alertas por câmera:")
        camera_alerts = db.query(
            Alert.camera_id,
            func.count(Alert.id).label('count')
        ).group_by(Alert.camera_id).all()
        
        for camera_id, count in camera_alerts:
            camera = db.query(Camera).filter(Camera.id == camera_id).first()
            camera_name = camera.name if camera else f"ID {camera_id}"
            print(f"  • {camera_name}: {count}")
        
        print("\n" + "="*80 + "\n")
        
    except Exception as e:
        print(f"❌ Erro ao consultar alertas: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    check_alerts()
