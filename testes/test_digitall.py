import importlib.util, os, pathlib, unittest
spec=importlib.util.spec_from_file_location("atualizar",pathlib.Path(__file__).parent.parent/"scripts/atualizar.py")
m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
class Digitall(unittest.TestCase):
 def base(self): return {"vendas":{"kiwify":{"vendas":None,"valor":999,"reembolsos":9}}}
 def test_kiwify_so_quantidade(self):
  os.environ.update(KIWIFY_CLIENT_ID="a",KIWIFY_CLIENT_SECRET="b",KIWIFY_ACCOUNT_ID="c")
  orig=m._json_request
  m._json_request=lambda url,*a,**k: {"access_token":"x"} if "oauth" in url else {"total_sales":3,"total_net_amount":25956}
  try:
   d=self.base(); m.update_kiwify(d)
   self.assertEqual(d["vendas"]["kiwify"]["vendas"],3)
   self.assertNotIn("valor",d["vendas"]["kiwify"]); self.assertNotIn("reembolsos",d["vendas"]["kiwify"])
  finally: m._json_request=orig
 def test_ads_saldo_so_se_ler(self):
  os.environ.update(GOOGLE_ADS_DEVELOPER_TOKEN="d",GOOGLE_ADS_CUSTOMER_ID="123")
  orig=m._json_request; m._google_token=lambda:"x"
  def fake(url,*a,**k):
   q=k["body"]["query"] if "body" in k else a[1]["query"]
   if "account_budget" in q: return [{"results":[{"accountBudget":{"adjustedSpendingLimitMicros":"40000000","amountServedMicros":"5000000"}}]}]
   return [{"results":[{"metrics":{"costMicros":"5000000","clicks":"7","impressions":"123"}}]}]
  m._json_request=fake
  try:
   d=self.base(); m.update_google_ads(d); ads=d["vendas"]["google_ads"]
   self.assertEqual(ads["cliques"],7); self.assertEqual(ads["impressoes"],123)
   self.assertEqual(ads["investido"],40.0); self.assertEqual(ads["saldo_gasto"],5.0)
   self.assertEqual(ads["gasto"],5.0); self.assertEqual(ads["saldo"],35.0)
  finally: m._json_request=orig
 def test_ads_sem_orcamento_investido_null(self):
  # Sem account_budget legível: cliques/impressões/saldo gasto reais, mas
  # investido/restante ficam null (nunca estimados pelo Pix).
  os.environ.update(GOOGLE_ADS_DEVELOPER_TOKEN="d",GOOGLE_ADS_CUSTOMER_ID="123")
  orig=m._json_request; m._google_token=lambda:"x"
  def fake(url,*a,**k):
   q=k["body"]["query"] if "body" in k else a[1]["query"]
   if "account_budget" in q: return [{"results":[]}]
   return [{"results":[{"metrics":{"costMicros":"2000000","clicks":"3","impressions":"50"}}]}]
  m._json_request=fake
  try:
   d=self.base(); m.update_google_ads(d); ads=d["vendas"]["google_ads"]
   self.assertEqual((ads["cliques"],ads["impressoes"],ads["saldo_gasto"]),(3,50,2.0))
   self.assertIsNone(ads["investido"]); self.assertIsNone(ads["saldo"])
  finally: m._json_request=orig
 def test_ga4(self):
  os.environ["GA4_PROPERTY_ID"]="123"; orig=m._json_request; m._google_token=lambda:"x"
  m._json_request=lambda url,*a,**k: {"rows":[{"metricValues":[{"value":"12"}]}]} if "dimensions" not in str(a)+str(k) else {"rows":[{"metricValues":[{"value":"4"}]}]}
  try:
   d=self.base(); m.update_site_ga4(d); self.assertEqual(d["vendas"]["site"]["visitas"],12); self.assertEqual(d["vendas"]["site"]["produtos_clicados"],4)
  finally: m._json_request=orig
if __name__=="__main__": unittest.main()
