import importlib.util, pathlib, unittest
spec=importlib.util.spec_from_file_location("atualizar",pathlib.Path(__file__).parents[1]/"scripts/atualizar.py")
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
class FacebookTotais(unittest.TestCase):
    def test_soma_geral_sem_duplicar_reel(self):
        def api(path,params,tok=None):
            if path.endswith("/published_posts"):
                return {"data":[
                    {"id":"p1","reactions":{"summary":{"total_count":10}},"comments":{"summary":{"total_count":2}}},
                    {"id":"p2","object_id":"v2","reactions":{"summary":{"total_count":5}},"comments":{"summary":{"total_count":3}}}]}
            if path=="/p1/insights":
                return {"data":[{"name":"post_media_view","values":[{"value":100}]}]}
            if path=="/p2/insights":
                return {"data":[{"name":"fb_reels_total_plays","values":[{"value":200}]},{"name":"post_media_view","values":[{"value":200}]}]}
            raise AssertionError(path)
        t=mod._facebook_totais(api,"page","tok")
        self.assertEqual((t["visualizacoes"],t["reacoes"],t["comentarios"],t["publicacoes"]),(300,15,5,2))
    def test_views_parcial_nao_vira_total(self):
        def api(path,params,tok=None):
            if path.endswith("/published_posts"):
                return {"data":[{"id":"p1","reactions":{"summary":{"total_count":1}},"comments":{"summary":{"total_count":0}}}]}
            raise RuntimeError("sem insight")
        t=mod._facebook_totais(api,"page","tok")
        self.assertIsNone(t["visualizacoes"]); self.assertEqual(t["reacoes"],1)
if __name__=="__main__": unittest.main()
