# Génère les conformations 3D (RDKit ETKDG + MMFF) de la bibliothèque de molécules. Usage : python tools/molecules.py
import json
from rdkit import Chem
from rdkit.Chem import AllChem, rdMolDescriptors
A="c1nc(N)c2ncn(C2n1)"
ade="n1cnc2c(N)ncnc12"
L={
"glucose":("D-glucose (β-pyranose)","OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O"),
"fructose":("D-fructose (β-furanose)","OC[C@H]1O[C@](O)(CO)[C@@H](O)[C@@H]1O"),
"galactose":("D-galactose (β-pyranose)","OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@H]1O"),
"saccharose":("Saccharose","OC[C@H]1O[C@H](O[C@]2(CO)O[C@H](CO)[C@@H](O)[C@@H]2O)[C@H](O)[C@@H](O)[C@@H]1O"),
"lactose":("Lactose","OC[C@H]1O[C@@H](O[C@H]2[C@H](O)[C@@H](O)[C@H](O)O[C@@H]2CO)[C@H](O)[C@@H](O)[C@H]1O"),
"glucose-6-phosphate":("Glucose-6-phosphate","O=P([O-])([O-])OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O"),
"fructose-6-phosphate":("Fructose-6-phosphate","O=P([O-])([O-])OC[C@H]1O[C@](O)(CO)[C@@H](O)[C@@H]1O"),
"fructose-1,6-bisphosphate":("Fructose-1,6-bisphosphate","O=P([O-])([O-])OC[C@H]1O[C@](O)(COP(=O)([O-])[O-])[C@@H](O)[C@@H]1O"),
"dhap":("Dihydroxyacétone-phosphate","OCC(=O)COP(=O)([O-])[O-]"),
"g3p":("Glycéraldéhyde-3-phosphate","O=C[C@H](O)COP(=O)([O-])[O-]"),
"1,3-bpg":("1,3-bisphosphoglycérate","O=C(OP(=O)([O-])[O-])[C@H](O)COP(=O)([O-])[O-]"),
"3-pg":("3-phosphoglycérate","O=C([O-])[C@H](O)COP(=O)([O-])[O-]"),
"2-pg":("2-phosphoglycérate","O=C([O-])[C@@H](CO)OP(=O)([O-])[O-]"),
"pep":("Phosphoénolpyruvate","C=C(OP(=O)([O-])[O-])C(=O)[O-]"),
"pyruvate":("Pyruvate","CC(=O)C(=O)[O-]"),"lactate":("L-lactate","C[C@H](O)C(=O)[O-]"),
"acetate":("Groupe acétyle (acétate)","CC(=O)[O-]"),"oxaloacetate":("Oxaloacétate","O=C([O-])CC(=O)C(=O)[O-]"),
"citrate":("Citrate","O=C([O-])CC(O)(CC(=O)[O-])C(=O)[O-]"),"isocitrate":("Isocitrate","O=C([O-])C[C@@H](C(=O)[O-])[C@@H](O)C(=O)[O-]"),
"alpha-cetoglutarate":("α-cétoglutarate","O=C([O-])CCC(=O)C(=O)[O-]"),"succinate":("Succinate","O=C([O-])CCC(=O)[O-]"),
"fumarate":("Fumarate","O=C([O-])/C=C/C(=O)[O-]"),"malate":("L-malate","O=C([O-])C[C@H](O)C(=O)[O-]"),
"atp":("ATP","Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)([O-])OP(=O)([O-])OP(=O)([O-])[O-])[C@@H](O)[C@H]1O"),
"adp":("ADP","Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)([O-])OP(=O)([O-])[O-])[C@@H](O)[C@H]1O"),
"amp":("AMP","Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)([O-])[O-])[C@@H](O)[C@H]1O"),
"eau":("Eau","O"),"dioxygene":("Dioxygène","O=O"),"dioxyde-de-carbone":("Dioxyde de carbone","O=C=O"),"ammoniac":("Ammoniac","N"),"methane":("Méthane","C"),
"uree":("Urée","NC(N)=O"),"ethanol":("Éthanol","CCO"),"acide-urique":("Acide urique","O=c1[nH]c(=O)c2[nH]c(=O)[nH]c2[nH]1"),"creatinine":("Créatinine","CN1CC(=O)NC1=N"),
"acide-palmitique":("Acide palmitique (C16:0)","CCCCCCCCCCCCCCCC(=O)O"),"acide-oleique":("Acide oléique (C18:1 ω9)","CCCCCCCC/C=C\\CCCCCCCC(=O)O"),
"acide-stearique":("Acide stéarique (C18:0)","CCCCCCCCCCCCCCCCCC(=O)O"),"acide-linoleique":("Acide linoléique (C18:2 ω6)","CCCCC/C=C\\C/C=C\\CCCCCCCC(=O)O"),
"acide-alpha-linolenique":("Acide α-linolénique (C18:3 ω3)","CC/C=C\\C/C=C\\C/C=C\\CCCCCCCC(=O)O"),"acide-arachidonique":("Acide arachidonique (C20:4 ω6)","CCCCC/C=C\\C/C=C\\C/C=C\\C/C=C\\CCCC(=O)O"),
"glycerol":("Glycérol","OCC(O)CO"),"cholesterol":("Cholestérol","C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C"),
"cortisol":("Cortisol","C[C@]12CCC(=O)C=C1CC[C@@H]3[C@@H]2[C@H](C[C@]4([C@H]3CC[C@@]4(C(=O)CO)O)C)O"),
"testosterone":("Testostérone","C[C@]12CC[C@H]3[C@H]([C@@H]1CC[C@@H]2O)CCC4=CC(=O)CC[C@]34C"),
"oestradiol":("Estradiol","C[C@]12CC[C@H]3[C@H]([C@@H]1CC[C@@H]2O)CCC4=C3C=CC(=C4)O"),
"adrenaline":("Adrénaline","CNC[C@H](O)c1ccc(O)c(O)c1"),"dopamine":("Dopamine","NCCc1ccc(O)c(O)c1"),"serotonine":("Sérotonine","NCCc1c[nH]c2ccc(O)cc12"),
"acetylcholine":("Acétylcholine","CC(=O)OCC[N+](C)(C)C"),"gaba":("GABA","NCCCC(=O)O"),"histamine":("Histamine","NCCc1c[nH]cn1"),
"adenine":("Adénine","Nc1ncnc2[nH]cnc12"),"guanine":("Guanine","Nc1nc(=O)c2[nH]cnc2[nH]1"),"cytosine":("Cytosine","Nc1cc[nH]c(=O)n1"),"thymine":("Thymine","Cc1c[nH]c(=O)[nH]c1=O"),"uracile":("Uracile","O=c1cc[nH]c(=O)[nH]1"),
"cafeine":("Caféine","Cn1cnc2c1c(=O)n(C)c(=O)n2C"),"aspirine":("Aspirine","CC(=O)Oc1ccccc1C(=O)O"),"paracetamol":("Paracétamol","CC(=O)Nc1ccc(O)cc1"),
"acide-ascorbique":("Vitamine C","OC[C@H](O)[C@H]1OC(=O)C(O)=C1O"),"ubiquinone-noyau":("Ubiquinone (noyau quinone)","COC1=C(OC)C(=O)C(CC=C(C)C)=C(C)C1=O"),
"acetone":("Acétone","CC(C)=O"),"acetoacetate":("Acétoacétate","CC(=O)CC(=O)[O-]"),"beta-hydroxybutyrate":("β-hydroxybutyrate","C[C@@H](O)CC(=O)[O-]"),
}
aa={"glycine":"NCC(=O)O","alanine":"C[C@H](N)C(=O)O","valine":"CC(C)[C@H](N)C(=O)O","leucine":"CC(C)C[C@H](N)C(=O)O","isoleucine":"CC[C@H](C)[C@H](N)C(=O)O","proline":"O=C(O)[C@@H]1CCCN1","phenylalanine":"N[C@@H](Cc1ccccc1)C(=O)O","tryptophane":"N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O","tyrosine":"N[C@@H](Cc1ccc(O)cc1)C(=O)O","serine":"N[C@@H](CO)C(=O)O","threonine":"C[C@@H](O)[C@H](N)C(=O)O","cysteine":"N[C@@H](CS)C(=O)O","methionine":"CSCC[C@H](N)C(=O)O","asparagine":"NC(=O)C[C@H](N)C(=O)O","glutamine":"NC(=O)CC[C@H](N)C(=O)O","aspartate":"N[C@@H](CC(=O)[O-])C(=O)O","glutamate":"N[C@@H](CCC(=O)[O-])C(=O)O","lysine":"NCCCC[C@H](N)C(=O)O","arginine":"NC(=N)NCCC[C@H](N)C(=O)O","histidine":"N[C@@H](Cc1c[nH]cn1)C(=O)O"}
for k,v in aa.items(): L[k]=((k if k in("aspartate","glutamate","glycine") else "L-"+k).capitalize() if 0 else {"phenylalanine":"L-phénylalanine","serine":"L-sérine","threonine":"L-thréonine","cysteine":"L-cystéine","methionine":"L-méthionine","glycine":"Glycine"}.get(k,"L-"+k),v)
out={}
for k,(nom,smi) in L.items():
    m=Chem.MolFromSmiles(smi); mh=Chem.AddHs(m); 
    if mh.GetNumAtoms()>1: 
        assert AllChem.EmbedMolecule(mh,randomSeed=7)==0,k
        if AllChem.MMFFHasAllMoleculeParams(mh): AllChem.MMFFOptimizeMolecule(mh,maxIters=1000)
    c=mh.GetConformer().GetPositions(); c=c-c.mean(0)
    ch=Chem.FindMolChiralCenters(m,useLegacyImplementation=False)
    Chem.Kekulize(mh)
    out[k]=dict(nom=nom,f=rdMolDescriptors.CalcMolFormula(m),m=round(rdMolDescriptors.CalcExactMolWt(m),2),a=[[a.GetSymbol(),*[round(float(x),2) for x in c[a.GetIdx()]]] for a in mh.GetAtoms()],l=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx(),int(b.GetBondTypeAsDouble())] for b in mh.GetBonds()])
    if k in("glucose","galactose","fructose","pyruvate","cholesterol","g3p","malate"): print(k,out[k]["f"],out[k]["m"],ch)
json.dump(out,open("public/molecules.json","w"),ensure_ascii=False,separators=(",",":")); print(len(out))
