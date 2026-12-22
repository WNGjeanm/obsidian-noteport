$ErrorActionPreference='Stop'
$taskRepo=(Resolve-Path '.').Path
$taskWord=New-Object -ComObject Word.Application
$taskWord.Visible=$false
$taskWord.DisplayAlerts=0
$taskReport=@()
try {
 foreach($taskName in @('examples/sample-captions')) {
  $taskDoc=$taskWord.Documents.Open("$taskRepo\$taskName.docx",$false,$false)
  try {
   $taskDoc.Fields.Update() | Out-Null
   $taskFields=@()
   foreach($taskField in $taskDoc.Fields) {
    if($taskField.Type -eq 12){$taskFields+=@{code=$taskField.Code.Text.Trim();value=$taskField.Result.Text.Trim()}}
   }
   $taskExpected=8
   if($taskFields.Count -ne $taskExpected){throw "Expected $taskExpected sequence fields, got $($taskFields.Count)"}
   $taskCaptions=@()
   foreach($taskPara in $taskDoc.Paragraphs) {
    if($taskPara.Range.Style.NameLocal -eq $taskDoc.Styles.Item(-35).NameLocal) {
     if($taskPara.Alignment -ne 1){throw 'Caption not centered'}
     $taskCaptions+=@{text=$taskPara.Range.Text.Trim();style=$taskPara.Range.Style.NameLocal;page=$taskPara.Range.Information(3)}
    }
   }
   if($taskCaptions.Count -ne $taskExpected){throw 'Not recognized as built-in Caption style'}
   foreach($taskShape in $taskDoc.InlineShapes) {if($taskShape.Range.ParagraphFormat.Alignment -ne 1){throw 'Image not centered'}}
   $taskItems=@{}
   foreach($taskLabel in @('图','表')) {
    $taskRefs=@($taskDoc.GetCrossReferenceItems($taskLabel))
    if($taskRefs.Count -lt 1){throw "No cross-reference items for $taskLabel"}
    $taskItems[$taskLabel]=$taskRefs
   }
   $taskDoc.ExportAsFixedFormat("$taskRepo\work\$(Split-Path $taskName -Leaf).pdf",17)
   if(($taskItems['图'] -join '|') -notmatch '图 2-1 示例关系图' -or ($taskItems['表'] -join '|') -notmatch '表 1-5 模块清单'){throw 'Chapter captions not recognized by Word'}
   $taskPages=$taskDoc.ComputeStatistics(2)
   if($taskName -like 'examples*') {
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskRange.InsertParagraphAfter()
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskTOF=$taskDoc.TablesOfFigures.Add($taskRange,'图')
    $taskTOF.Update()
    if($taskTOF.Range.Text -notmatch '流程图' -or $taskTOF.Range.Text -notmatch '阅读计划'){throw 'Figure directory missing captions'}
    $taskFigureDirectory=$taskTOF.Range.Text
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskRange.InsertParagraphAfter()
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskTableTOF=$taskDoc.TablesOfFigures.Add($taskRange,'表')
    $taskTableTOF.Update()
    if($taskTableTOF.Range.Text -notmatch '交付矩阵'){throw 'Table directory missing captions'}
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskRange.InsertParagraphAfter()
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskRange.InsertCrossReference('图',3,1,$true)
    $taskReferences=@($taskDoc.Fields | Where-Object {$_.Type -eq 3})
    if($taskReferences.Count -ne 1 -or $taskReferences[0].Result.Text -notmatch '图 1'){throw 'Cross-reference insertion failed'}
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskRange.InsertParagraphAfter()
    $taskRange=$taskDoc.Range($taskDoc.Content.End-1,$taskDoc.Content.End-1)
    $taskRange.InsertCrossReference('图',3,3,$true)
    $taskChapterReferences=@($taskDoc.Fields | Where-Object {$_.Type -eq 3 -and $_.Result.Text -eq '图 2-1'})
    if($taskChapterReferences.Count -ne 1){throw 'Chapter caption cross-reference failed'}
    # Add a sequence before the existing figures, then prove they update to 2 and 3.
    $taskRange=$taskDoc.Range(0,0)
    $taskDoc.Fields.Add($taskRange,12,'图 \* ARABIC',$false) | Out-Null
    $taskDoc.Fields.Update() | Out-Null
    $taskNumbers=@($taskDoc.Fields | Where-Object {$_.Type -eq 12 -and $_.Code.Text -match 'SEQ 图 '} | ForEach-Object {$_.Result.Text.Trim()})
    if(($taskNumbers -join ',') -ne '1,2,3,1,2'){throw "Sequence update failed: $taskNumbers"}
   }
   $taskReport+=@{name=$taskName;wordVersion=$taskWord.Version;pages=$taskPages;fields=$taskFields;captions=$taskCaptions;crossReferenceItems=$taskItems;figureDirectory=$taskFigureDirectory}
  } finally {$taskDoc.Close(0)}
 }
} finally {$taskWord.Quit()}
$taskReport | ConvertTo-Json -Depth 8 | Set-Content -Encoding UTF8 work/public-captions-word-report.json
$taskReport | ConvertTo-Json -Depth 8
