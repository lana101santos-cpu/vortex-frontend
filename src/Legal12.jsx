// Textos-base. Só descrevem o que o sistema faz. Faltam a revisão de um advogado e os dados do responsável.
import {MARCA} from "./marca.mjs";
import {irPara} from "./ui12.jsx";
const Aviso=()=><p className="d12-faixa" role="note"><b>Versão preliminar, pendente de revisão profissional.</b> Este texto descreve como a {MARCA.produto} funciona hoje. Ele ainda não foi revisado por um advogado e não é a versão definitiva. A identificação completa da empresa responsável e do encarregado de dados será incluída nessa revisão.</p>;
const P=({t,children})=><><h2>{t}</h2>{children}</>;
const Suporte=()=><button type="button" className="d12-link" onClick={()=>irPara("suporte")}>Central de suporte</button>;

export default function Legal12({tipo}){
  return <article className="d12-pagina d12-estreita d12-texto">{tipo==="termos"?<>
    <h1>Termos de uso</h1><Aviso/>
    <P t={`O que é a ${MARCA.produto}`}><p>A {MARCA.produto} é uma assistente de inteligência artificial para conversar, analisar arquivos, programar e criar imagens, vídeos e músicas. É um produto da {MARCA.empresa}.</p></P>
    <P t="Sua conta"><p>O acesso é feito com uma conta Google. Você é responsável por manter essa conta segura. Ações feitas com a sua sessão são registradas como suas.</p></P>
    <P t="As respostas podem errar"><p>Respostas de inteligência artificial podem estar erradas, incompletas ou desatualizadas. Confira o que for importante. Não use as respostas no lugar de orientação médica, jurídica ou financeira de um profissional.</p></P>
    <P t="Mensagens e créditos"><ul><li>As mensagens do chat têm limite diário conforme o plano e renovam à meia-noite de Brasília.</li><li>Os créditos são usados em imagens, vídeos e músicas. O valor aparece antes de você confirmar.</li><li>Se uma geração falhar, os créditos reservados voltam ao saldo.</li><li>Créditos não são dinheiro e não podem ser transferidos entre contas.</li></ul></P>
    <P t="Pagamentos"><p>As assinaturas ainda não estão abertas. As regras de contratação, cancelamento e reembolso serão publicadas aqui antes da primeira venda.</p></P>
    <P t="Uso responsável"><p>Não use a {MARCA.produto} para praticar crimes, enganar ou assediar pessoas, criar conteúdo sexual com menores, violar direitos de terceiros ou tentar burlar limites e proteções do sistema.</p></P>
    <P t="O que você envia e cria"><p>Envie somente arquivos que você tem o direito de usar. O uso das criações também depende das regras dos serviços que as geram, e elas podem ter restrições próprias.</p></P>
    <P t="Mudanças e indisponibilidade"><p>Recursos podem ser alterados, pausados ou ficar fora do ar, inclusive por falha de serviços externos.</p></P>
    <P t="Contato"><p>Use a <Suporte/>. Veja também a <button type="button" className="d12-link" onClick={()=>irPara("privacidade")}>política de privacidade</button>.</p></P>
  </>:<>
    <h1>Política de privacidade</h1><Aviso/>
    <P t="O que guardamos"><ul><li><b>Conta:</b> nome, e-mail, foto e identificador informados pelo Google no login.</li><li><b>Preferências:</b> como você quer ser chamado, personalidade da assistente e opções de pesquisa.</li><li><b>Conversas e criações:</b> o texto das conversas, a descrição do que você gerou e o endereço dos arquivos, para abrir em qualquer aparelho seu.</li><li><b>Uso:</b> mensagens do dia, saldo e movimentações de créditos.</li><li><b>Atendimento:</b> os relatos que você envia ao suporte.</li></ul></P>
    <P t="O que não guardamos"><ul><li>Arquivos anexados ao chat são usados para gerar a resposta e não ficam no seu histórico; só o nome do arquivo e a resposta ficam.</li><li>Não pedimos nem guardamos o número do seu cartão.</li><li>Sua localização só é usada se você permitir, de forma aproximada, para a previsão do tempo.</li></ul></P>
    <P t="Quem recebe seus dados para o serviço funcionar"><div className="d12-tabela" tabIndex={0} role="region" aria-label="Serviços externos"><table><thead><tr><th scope="col">Serviço</th><th scope="col">Para quê</th></tr></thead><tbody>{[["Google","Login da conta"],["Google Gemini, Groq e OpenRouter","Responder às mensagens do chat, conforme o modelo escolhido"],["Google Gemini","Analisar arquivos, fotos, áudios e vídeos anexados"],["Google Cloud Vision","Buscar imagens parecidas, somente se você ligar essa opção"],["Tavily","Pesquisar na internet quando a pergunta precisa"],["WeatherAPI","Previsão do tempo"],["FAL","Gerar imagens e vídeos a partir da sua descrição e das fotos enviadas"],["ElevenLabs","Gerar música e, quando ativa, voz"],["Mercado Pago","Processar pagamentos, quando as vendas abrirem"]].map(([a,b])=><tr key={a+b}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table></div><p>Cada serviço tem a própria política. Evite enviar senhas, documentos e dados de outras pessoas.</p></P>
    <P t="Suas escolhas"><ul><li>Baixar ou apagar suas conversas no <button type="button" className="d12-link" onClick={()=>irPara("historico_chat")}>histórico</button>.</li><li>Excluir criações em <button type="button" className="d12-link" onClick={()=>irPara("biblioteca")}>Minhas criações</button>.</li><li>Desligar a pesquisa automática nas <button type="button" className="d12-link" onClick={()=>irPara("config")}>configurações</button>.</li><li>Pedir acesso, correção ou exclusão da conta e dos dados pela <Suporte/>.</li></ul></P>
    <P t="Armazenamento no navegador"><p>Usamos um cookie de sessão para manter você conectado e o armazenamento do navegador para guardar uma cópia do histórico e das preferências. Não usamos cookies de publicidade.</p></P>
    <P t="Prazos e bases legais"><p>Os prazos de guarda e as bases legais de cada tratamento ainda serão definidos na revisão profissional.</p></P>
  </>}</article>;
}
