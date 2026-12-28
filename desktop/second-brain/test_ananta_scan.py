import io, json, unittest
from unittest.mock import patch
from test_letters import app, sample, Image
import ananta_scan as scanner


def package(data):
    payload = {"filename":"Test.png","pages":[{"mime":"image/png","data":app.b64(data)}]}
    return {"package":{"v":2,"kind":"direct","payload":app.b64(json.dumps(payload).encode())},
            "scan":{"agent":"Ananta","vision":True}}


def send(data):
    return app.app.test_client().post("/api/import-direct", base_url="http://127.0.0.1:17697",
        headers={"X-SB-Token":app.TOKEN}, json=data)


class Scanner(unittest.TestCase):
    def test_import(self):
        with patch.object(app,"DB",app.VAULT/"test-scan.db"):
            self.check_import()

    def check_import(self):
        data = package(sample()+b"scan-test")
        data["scan"]["agent"] = "Invalid"
        self.assertEqual(send(data).status_code,400)
        data["scan"]["agent"] = "Ananta"
        with patch.object(scanner,"vision",side_effect=AssertionError), patch.object(scanner.urllib.request,"build_opener",side_effect=OSError):
            result = send(data).json
            self.assertEqual(result["summary"]["category"],"Finanzen")
            self.assertTrue(send(data).json["duplicate"])
            self.assertTrue(app.search("Testprojekt"))

    def test_conflict(self):
        with patch.object(scanner,"read_words",return_value=("Rechnung von Test 42",42)), patch.object(scanner,"vision",return_value="Rechnung von Test 92"):
            text,method,report = scanner.scan(sample(),app.VAULT,300)
            self.assertEqual(text,"Rechnung von Test 42")
            self.assertIn("abweichend",method)

    def test_improved(self):
        with patch.object(scanner,"read_words",return_value=("Rechnung von Test 42",42)), patch.object(scanner,"vision",return_value="Rechnung von Test Betrag 42"):
            text,method,report = scanner.scan(sample(),app.VAULT,300)
            self.assertIn("Betrag",text)
            self.assertIn("Qwen",method)


if __name__=="__main__":
    out=io.BytesIO()
    Image.open(io.BytesIO(sample())).rotate(9,expand=True,fillcolor="white").save(out,"PNG")
    data=package(out.getvalue())
    first=send(data)
    print(first.status_code,first.json.get("summary"),flush=True)
    assert first.json["receipt"] and send(data).json["duplicate"] and app.search("Testprojekt")
