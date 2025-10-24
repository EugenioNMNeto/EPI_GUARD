"""Teste de senha diretamente"""
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Testar hash e verify
senha_teste = "123456"
print(f"Senha teste: '{senha_teste}'")
print(f"Tamanho: {len(senha_teste)} caracteres, {len(senha_teste.encode('utf-8'))} bytes")

# Criar hash
hash_senha = pwd_context.hash(senha_teste)
print(f"\nHash gerado: {hash_senha}")
print(f"Tamanho do hash: {len(hash_senha)} caracteres")

# Verificar
resultado = pwd_context.verify(senha_teste, hash_senha)
print(f"\nVerificação OK: {resultado}")

# Testar com senha longa
senha_longa = "a" * 100
print(f"\n\nTeste com senha longa: {len(senha_longa)} caracteres")
try:
    hash_longo = pwd_context.hash(senha_longa)
    print(f"Hash criado: {hash_longo[:60]}...")
    
    resultado = pwd_context.verify(senha_longa, hash_longo)
    print(f"Verificação OK: {resultado}")
except Exception as e:
    print(f"ERRO: {e}")

# Tentar verificar senha longa contra hash do banco
hash_do_banco = "$2b$12$zi6kmQMAlEeZs2Kufh98F.jEHjfbYoIm2bauGH91CB9lOKCmt8KyS"
print(f"\n\nTeste com hash do banco")
print(f"Hash: {hash_do_banco}")

try:
    resultado = pwd_context.verify("123456", hash_do_banco)
    print(f"Verificação com '123456': {resultado}")
except Exception as e:
    print(f"ERRO ao verificar: {e}")
