"""Create a local test certificate. Never overwrite a deployment certificate."""
from pathlib import Path
import datetime as dt, ipaddress, sys
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
folder=Path(__file__).resolve().parent/'tls'
folder.mkdir(exist_ok=True)
key_path=folder/'privkey.pem';cert_path=folder/'fullchain.pem'
if key_path.exists() or cert_path.exists():raise FileExistsError('Existing certificate or key')
key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
name=x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,'ToonStrike local test')])
now=dt.datetime.now(dt.timezone.utc)
names=[x509.DNSName('localhost')]+[x509.IPAddress(ipaddress.ip_address(x)) for x in ['127.0.0.1',*sys.argv[1:]]]
cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(now-dt.timedelta(minutes=5)).not_valid_after(now+dt.timedelta(days=30)).add_extension(x509.SubjectAlternativeName(names),critical=False).sign(key,hashes.SHA256()))
key_path.write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
