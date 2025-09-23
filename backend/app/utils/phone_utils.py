"""
Utilitários para validação e normalização de telefones
"""
import re
from typing import Optional

def clean_phone(phone: Optional[str]) -> str:
    """Remove todos os caracteres não numéricos do telefone"""
    if not phone:
        return ""
    return re.sub(r'\D', '', phone)

def normalize_phone(phone: Optional[str]) -> Optional[str]:
    """
    Normaliza o telefone para formato padrão (apenas números)
    Ex: (11) 99988-7766 -> 11999887766
    """
    if not phone:
        return None
    
    cleaned = clean_phone(phone)
    
    # Se tem menos de 10 dígitos, não é válido
    if len(cleaned) < 10:
        return None
    
    # Se tem mais de 11 dígitos, pega apenas os últimos 11
    if len(cleaned) > 11:
        cleaned = cleaned[-11:]
    
    return cleaned

def format_phone_display(phone: Optional[str]) -> Optional[str]:
    """
    Formata o telefone para exibição
    Ex: 11999887766 -> (11) 99988-7766
    """
    if not phone:
        return None
    
    cleaned = clean_phone(phone)
    
    if len(cleaned) == 11:
        return f"({cleaned[:2]}) {cleaned[2:7]}-{cleaned[7:]}"
    elif len(cleaned) == 10:
        return f"({cleaned[:2]}) {cleaned[2:6]}-{cleaned[6:]}"
    
    return phone

def is_valid_phone(phone: Optional[str]) -> bool:
    """
    Verifica se o telefone está em um formato válido
    """
    if not phone:
        return False
    
    cleaned = clean_phone(phone)
    
    # Verifica se tem 10 ou 11 dígitos
    if len(cleaned) not in [10, 11]:
        return False
    
    # Verifica se o DDD é válido (11-99)
    try:
        ddd = int(cleaned[:2])
        if ddd < 11 or ddd > 99:
            return False
    except ValueError:
        return False
    
    # Para celular (11 dígitos), o terceiro dígito deve ser 9
    if len(cleaned) == 11 and cleaned[2] != '9':
        return False
    
    return True

def is_phone_number(value: str) -> bool:
    """
    Detecta se uma string representa um número de telefone
    """
    if not value:
        return False
    
    cleaned = clean_phone(value)
    
    # Considera telefone se tem entre 10-11 dígitos
    if len(cleaned) >= 10 and len(cleaned) <= 11:
        try:
            ddd = int(cleaned[:2])
            return 11 <= ddd <= 99
        except ValueError:
            return False
    
    return False