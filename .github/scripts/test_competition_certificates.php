<?php
declare(strict_types=1);
require 'run/competition-certificates.php';
function check(bool $ok,string $m):void {if(!$ok)throw new RuntimeException($m);}
$r=[];for($i=1;$i<=5;$i++)$r[$i]=['first_name'=>'นักกีฬา','last_name'=>(string)$i,'school_name'=>'A'];
$reg=['id'=>11,'event_name'=>'วิ่งผลัด 10 ปี','category'=>'วิ่งผลัด','level'=>'ประถม','school_name'=>'A','runner_ids'=>'1,2,3,4,5'];
$f=['round'=>'ชิงชนะเลิศ','isSaved'=>true,'pendingDraw'=>false,'eventName'=>$reg['event_name'],'category'=>$reg['category'],'level'=>$reg['level'],'gender'=>'ชาย','ranks'=>[1=>'A']];
$checks=[11=>['runner:1'=>true,'runner:2'=>true,'runner:3'=>true,'runner:5'=>true]];
$x=bang1_certificate_rows([$f,$f],[$reg],$r,$checks);
check(count($x['data'])===4,'One certificate per confirmed relay member, no duplicate fixture');
check($x['data'][3]['name']==='นักกีฬา 5','Confirmed reserve selected, unconfirmed member excluded');
check(count(bang1_certificate_rows([$f],[$reg],$r,[])['warnings'])===1,'Oversubscribed roster requires review');
$f['round']='คัดเลือก';check(!bang1_certificate_rows([$f],[$reg],$r,$checks)['data'],'Preliminary excluded');
$f['round']='ชิงชนะเลิศ';$f['pendingDraw']=true;check(!bang1_certificate_rows([$f],[$reg],$r,$checks)['data'],'Pending draw excluded');
echo "PASS certificate athlete matching\n";
