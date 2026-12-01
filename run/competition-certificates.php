<?php
declare(strict_types=1);
/** Read-only certificates, based on the same final rankings as the scoreboard.
 * Never guess a relay or individual athlete from an oversized roster.
 */
function bang1_certificate_members(array $regs,array $runners,array $checks,int $capacity,string $school): array {
    if(count($regs)!==1)return [];
    $reg=$regs[0];$members=[];$checked=[];
    $ids=explode(',',(string)($reg['runner_ids']??''));
    foreach($ids as $raw){
        $raw=trim($raw);
        if(!ctype_digit($raw)||(int)$raw<=0)return [];
        $id=(int)$raw;
        if(isset($members[$id]))return [];
        $r=$runners[$id]??null;
        if(!$r||trim((string)$r['school_name'])!==$school)return [];
        $name=trim((string)$r['first_name'].' '.(string)$r['last_name']);
        if($name==='')return [];
        $members[$id]=['runnerId'=>$id,'name'=>$name];
        if(isset($checks[(int)$reg['id']]['runner:'.$id]))$checked[$id]=$members[$id];
    }
    if(count($checked)===$capacity)return array_values($checked);
    if(count($members)===$capacity)return array_values($members);
    return [];
}
function bang1_certificate_rows(array $fixtures,array $regs,array $runners,array $checks):array{
    $data=[];$warnings=[];$seen=[];
    foreach($fixtures as $f){
        if(($f['round']??'')!=='ชิงชนะเลิศ'||!empty($f['pendingDraw'])||empty($f['isSaved']))continue;
        $event=trim((string)$f['eventName']);$category=trim((string)$f['category']);$level=trim((string)$f['level']);
        $key=$event.'|'.$category.'|'.$level.'|'.(string)($f['gender']??'');
        $capacity=str_contains($category,'ผลัด')||str_contains($event,'ผลัด')?4:1;
        foreach([1,2,3] as $rank){
            $school=trim((string)($f['ranks'][$rank]??''));
            if($school==='')continue;
            $award=$key.'|'.$rank.'|'.$school;
            if(isset($seen[$award]))continue;
            $seen[$award]=true;
            $matching=array_values(array_filter($regs,static fn($r)=>
                trim((string)$r['event_name'])===$event &&
                trim((string)($r['category']??''))===$category &&
                trim((string)($r['level']??''))===$level &&
                trim((string)$r['school_name'])===$school));
            $members=bang1_certificate_members($matching,$runners,$checks,$capacity,$school);
            if(!$members){$warnings[]=['event'=>$event,'school'=>$school,'rank'=>$rank,'reason'=>'ไม่สามารถยืนยันรายชื่อผู้แข่งขันได้ครบ '.$capacity.' คน'];continue;}
            foreach($members as $m){
                $data[]=['eventKey'=>$key,'event'=>$event,'category'=>$category,'level'=>$level,
                    'gender'=>(string)($f['gender']??''),'rank'=>$rank,'school'=>$school,'name'=>$m['name']];
            }
        }
    }
    return ['success'=>true,'data'=>$data,'warnings'=>$warnings];
}
function bang1_competition_certificates():array{
    $runners=[];$checks=[];
    foreach(rows('SELECT id,school_name,first_name,last_name FROM runners') as $r)$runners[(int)$r['id']]=$r;
    foreach(rows('SELECT registration_id,athlete_key FROM race_athlete_checkins') as $c)
        $checks[(int)$c['registration_id']][(string)$c['athlete_key']]=true;
    return bang1_certificate_rows(staff_result_fixture_rows(),event_registration_rows(),$runners,$checks);
}
